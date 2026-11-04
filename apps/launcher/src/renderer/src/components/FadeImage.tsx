import { useState, type ImgHTMLAttributes } from 'react'

/**
 * <img> mờ dần vào khi tải xong thay vì "bụp" xuất hiện (gây cảm giác giật sau hiệu ứng chuyển trang).
 * Ảnh đã có trong bộ nhớ đệm thì hiện ngay, không chờ hiệu ứng.
 */
export function FadeImage({ className = '', onLoad, ...props }: ImgHTMLAttributes<HTMLImageElement>): React.JSX.Element {
  const [loaded, setLoaded] = useState(false)
  return (
    <img
      {...props}
      ref={(el) => {
        // Ảnh lấy từ cache: complete ngay khi gắn vào DOM → không cần mờ dần.
        if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true)
      }}
      onLoad={(e) => {
        setLoaded(true)
        onLoad?.(e)
      }}
      draggable={false}
      className={`transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  )
}
