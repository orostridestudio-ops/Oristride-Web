import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Nơi để dữ liệu dev / file build — NGOÀI thư mục dự án (thư mục dự án chỉ chứa code đẩy lên git).
 * Đặt trong .env ở gốc repo (không commit):  ORO_WORK_DIR=D:\Oro\dev
 * Không đặt thì dùng các thư mục cũ trong repo (đã nằm trong .gitignore).
 *
 *   <ORO_WORK_DIR>/cdn              dữ liệu của dev-cdn (game đã phát hành, bản cập nhật launcher)
 *   <ORO_WORK_DIR>/samples          build game mẫu
 *   <ORO_WORK_DIR>/builds/launcher  file cài launcher
 */
export const REPO_ROOT = resolve(import.meta.dirname, '../../..')

const envFile = resolve(REPO_ROOT, '.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)

export const WORK_DIR = process.env.ORO_WORK_DIR ? resolve(process.env.ORO_WORK_DIR) : null

export const CDN_ROOT = process.env.DEV_CDN_ROOT
  ? resolve(process.env.DEV_CDN_ROOT)
  : WORK_DIR
    ? resolve(WORK_DIR, 'cdn')
    : resolve(REPO_ROOT, '.dev-cdn')

export const SAMPLES_ROOT = WORK_DIR ? resolve(WORK_DIR, 'samples') : resolve(REPO_ROOT, 'sample-games/build')

export const LAUNCHER_BUILD_DIR = WORK_DIR ? resolve(WORK_DIR, 'builds', 'launcher') : resolve(REPO_ROOT, 'apps/launcher/dist')
