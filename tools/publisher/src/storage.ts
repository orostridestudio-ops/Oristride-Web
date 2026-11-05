import { createReadStream } from 'node:fs'
import { copyFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

/** Kho chứa file game: dev-cdn (thư mục trên máy) hoặc Cloudflare R2. */
export interface Storage {
  readonly label: string
  exists(key: string): Promise<boolean>
  putFile(key: string, absPath: string, opts: PutOptions): Promise<void>
  putJson(key: string, data: unknown, opts: PutOptions): Promise<void>
  getJson<T>(key: string): Promise<T | null>
}

export interface PutOptions {
  /** true = nội dung không bao giờ đổi (file theo hash, manifest) → cache lâu. */
  immutable: boolean
}

const CACHE_IMMUTABLE = 'public, max-age=31536000, immutable'
const CACHE_NONE = 'no-cache'

/** Ghi vào thư mục mà dev-cdn phục vụ. Ghi ra file tạm rồi đổi tên để không bao giờ lộ file dở dang. */
export class LocalStorage implements Storage {
  readonly label: string
  private readonly root: string

  constructor(root: string) {
    this.root = resolve(root)
    this.label = `local (${this.root})`
  }

  private pathOf(key: string): string {
    return resolve(this.root, key)
  }

  async exists(key: string): Promise<boolean> {
    return stat(this.pathOf(key)).then(
      () => true,
      () => false
    )
  }

  async putFile(key: string, absPath: string): Promise<void> {
    const dest = this.pathOf(key)
    await mkdir(dirname(dest), { recursive: true })
    const tmp = `${dest}.tmp-${process.pid}`
    await copyFile(absPath, tmp)
    await rename(tmp, dest)
  }

  async putJson(key: string, data: unknown): Promise<void> {
    const dest = this.pathOf(key)
    await mkdir(dirname(dest), { recursive: true })
    const tmp = `${dest}.tmp-${process.pid}`
    await writeFile(tmp, JSON.stringify(data, null, 2) + '\n')
    await rename(tmp, dest)
  }

  async getJson<T>(key: string): Promise<T | null> {
    try {
      return JSON.parse(await readFile(this.pathOf(key), 'utf8')) as T
    } catch {
      return null
    }
  }
}

export interface R2Config {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
}

/**
 * Cloudflare R2 qua API tương thích S3. Thư viện AWS SDK chỉ được nạp khi dùng R2.
 * Biến môi trường: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
 */
export class R2Storage implements Storage {
  readonly label: string
  private readonly cfg: R2Config
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private sdk: Promise<{ s3: any; client: any; lib: any }> | null = null

  constructor(cfg: R2Config) {
    this.cfg = cfg
    this.label = `R2 (bucket ${cfg.bucket})`
  }

  static fromEnv(): R2Storage {
    const need = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'] as const
    const missing = need.filter((k) => !process.env[k])
    if (missing.length) throw new Error(`Thiếu biến môi trường cho R2: ${missing.join(', ')} (đặt trong file .env ở gốc repo)`)
    return new R2Storage({
      accountId: process.env.R2_ACCOUNT_ID!,
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      bucket: process.env.R2_BUCKET!
    })
  }

  private load(): Promise<{ s3: any; client: any; lib: any }> {
    this.sdk ??= (async () => {
      const s3 = await import('@aws-sdk/client-s3')
      const lib = await import('@aws-sdk/lib-storage')
      const client = new s3.S3Client({
        region: 'auto',
        endpoint: `https://${this.cfg.accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId: this.cfg.accessKeyId, secretAccessKey: this.cfg.secretAccessKey }
      })
      return { s3, client, lib }
    })()
    return this.sdk
  }

  async exists(key: string): Promise<boolean> {
    const { s3, client } = await this.load()
    try {
      await client.send(new s3.HeadObjectCommand({ Bucket: this.cfg.bucket, Key: key }))
      return true
    } catch (err: any) {
      if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound') return false
      throw err
    }
  }

  async putFile(key: string, absPath: string, opts: PutOptions): Promise<void> {
    const { client, lib } = await this.load()
    const { size } = await stat(absPath)
    // Upload tự chia multipart cho file lớn, gửi song song từng phần.
    const upload = new lib.Upload({
      client,
      queueSize: 4,
      partSize: 16 * 1024 * 1024,
      params: {
        Bucket: this.cfg.bucket,
        Key: key,
        Body: createReadStream(absPath),
        ContentLength: size,
        ContentType: 'application/octet-stream',
        CacheControl: opts.immutable ? CACHE_IMMUTABLE : CACHE_NONE
      }
    })
    await upload.done()
  }

  async putJson(key: string, data: unknown, opts: PutOptions): Promise<void> {
    const { s3, client } = await this.load()
    await client.send(
      new s3.PutObjectCommand({
        Bucket: this.cfg.bucket,
        Key: key,
        Body: JSON.stringify(data, null, 2) + '\n',
        ContentType: 'application/json; charset=utf-8',
        CacheControl: opts.immutable ? CACHE_IMMUTABLE : CACHE_NONE
      })
    )
  }

  async delete(key: string): Promise<void> {
    const { s3, client } = await this.load()
    await client.send(new s3.DeleteObjectCommand({ Bucket: this.cfg.bucket, Key: key }))
  }

  async getJson<T>(key: string): Promise<T | null> {
    const { s3, client } = await this.load()
    try {
      const res = await client.send(new s3.GetObjectCommand({ Bucket: this.cfg.bucket, Key: key }))
      return JSON.parse(await res.Body.transformToString()) as T
    } catch (err: any) {
      if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NoSuchKey') return null
      throw err
    }
  }
}
