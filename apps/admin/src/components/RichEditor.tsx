import { useRef, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Images,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2
} from 'lucide-react'
import { uploadImage } from '../lib/upload'
import { MediaLibrary } from './MediaLibrary'

/**
 * Trình soạn bài viết: tiêu đề, chữ đậm/nghiêng/gạch chân, danh sách, trích dẫn, link, ảnh.
 * Ảnh: bấm nút, kéo thả hoặc dán (Ctrl+V) — tự upload lên CDN; hoặc chèn lại ảnh đã upload từ thư viện.
 * Trả về HTML; website lọc lại HTML này trước khi hiển thị.
 */
export function RichEditor({
  value,
  onChange,
  onError,
  folder = 'news',
  placeholder = 'Write your article here… (drop or paste images directly)'
}: {
  value: string
  onChange(html: string): void
  onError(msg: string): void
  /** Thư mục ảnh chèn vào nội dung trên CDN. */
  folder?: string
  placeholder?: string
}): React.JSX.Element {
  const [uploading, setUploading] = useState(0)
  const [library, setLibrary] = useState(false)
  const editorRef = useRef<Editor | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const insertImages = async (files: File[]): Promise<void> => {
    const images = files.filter((f) => f.type.startsWith('image/'))
    for (const file of images) {
      setUploading((n) => n + 1)
      try {
        const src = await uploadImage(file, folder)
        editorRef.current?.chain().focus().setImage({ src, alt: file.name.replace(/\.[^.]+$/, '') }).run()
      } catch (err) {
        onError((err as Error).message)
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' }
      }),
      Image.configure({ HTMLAttributes: { loading: 'lazy' } }),
      Placeholder.configure({ placeholder })
    ],
    content: value,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: { class: 'prose prose-invert max-w-none px-6 py-5' },
      handlePaste: (_view, event) => {
        const files = [...(event.clipboardData?.files ?? [])]
        if (!files.some((f) => f.type.startsWith('image/'))) return false
        void insertImages(files)
        return true
      },
      handleDrop: (_view, event) => {
        const files = [...((event as DragEvent).dataTransfer?.files ?? [])]
        if (!files.some((f) => f.type.startsWith('image/'))) return false
        event.preventDefault()
        void insertImages(files)
        return true
      }
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML())
  })
  // `value` chỉ dùng làm nội dung ban đầu: component cha chỉ render editor sau khi đã tải xong bài.
  editorRef.current = editor

  if (!editor) return <div className="h-[480px] rounded-xl border border-line bg-panel" />

  const setLink = (): void => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('Paste a link (leave empty to remove):', prev ?? 'https://')
    if (url === null) return
    if (url.trim() === '' || url.trim() === 'https://') editor.chain().focus().extendMarkRange('link').unsetLink().run()
    else editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  const B = (props: {
    title: string
    active?: boolean
    disabled?: boolean
    onClick(): void
    children: React.ReactNode
  }): React.JSX.Element => (
    <button
      type="button"
      title={props.title}
      disabled={props.disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onClick}
      className={`grid size-8 place-items-center rounded-md transition disabled:opacity-30 ${
        props.active ? 'bg-brand/25 text-white' : 'text-muted hover:bg-white/10 hover:text-white'
      }`}
    >
      {props.children}
    </button>
  )
  const Sep = (): React.JSX.Element => <div className="mx-1 h-5 w-px bg-line" />
  const c = (): ReturnType<Editor['chain']> => editor.chain().focus()

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-line bg-panel-2 px-2 py-1.5">
        <B title="Heading" active={editor.isActive('heading', { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()}>
          <Heading2 size={16} />
        </B>
        <B title="Subheading" active={editor.isActive('heading', { level: 3 })} onClick={() => c().toggleHeading({ level: 3 }).run()}>
          <Heading3 size={16} />
        </B>
        <Sep />
        <B title="Bold (Ctrl+B)" active={editor.isActive('bold')} onClick={() => c().toggleBold().run()}>
          <Bold size={16} />
        </B>
        <B title="Italic (Ctrl+I)" active={editor.isActive('italic')} onClick={() => c().toggleItalic().run()}>
          <Italic size={16} />
        </B>
        <B title="Underline (Ctrl+U)" active={editor.isActive('underline')} onClick={() => c().toggleUnderline().run()}>
          <Underline size={16} />
        </B>
        <B title="Strikethrough" active={editor.isActive('strike')} onClick={() => c().toggleStrike().run()}>
          <Strikethrough size={16} />
        </B>
        <Sep />
        <B title="Bulleted list" active={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}>
          <List size={16} />
        </B>
        <B title="Numbered list" active={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}>
          <ListOrdered size={16} />
        </B>
        <B title="Quote" active={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}>
          <Quote size={16} />
        </B>
        <B title="Divider" onClick={() => c().setHorizontalRule().run()}>
          <Minus size={16} />
        </B>
        <Sep />
        <B title="Insert link" active={editor.isActive('link')} onClick={setLink}>
          <Link2 size={16} />
        </B>
        <B title="Insert image" onClick={() => fileInput.current?.click()}>
          {uploading > 0 ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
        </B>
        <B title="Insert image from library" onClick={() => setLibrary(true)}>
          <Images size={16} />
        </B>
        <Sep />
        <B title="Undo (Ctrl+Z)" disabled={!editor.can().undo()} onClick={() => c().undo().run()}>
          <Undo2 size={16} />
        </B>
        <B title="Redo (Ctrl+Y)" disabled={!editor.can().redo()} onClick={() => c().redo().run()}>
          <Redo2 size={16} />
        </B>
        {uploading > 0 && <span className="ml-2 text-xs text-muted">Uploading {uploading} image(s)…</span>}
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          hidden
          onChange={(e) => {
            void insertImages([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
      </div>
      <EditorContent editor={editor} />
      {library && (
        <MediaLibrary
          multiple
          onPick={(urls) => {
            // Chèn cả loạt một lần: setImage nối tiếp sẽ thay mất ảnh vừa chèn (ảnh đó đang được chọn).
            editor
              .chain()
              .focus()
              .insertContent(urls.map((src) => ({ type: 'image', attrs: { src } })))
              .run()
          }}
          onClose={() => setLibrary(false)}
        />
      )}
    </div>
  )
}
