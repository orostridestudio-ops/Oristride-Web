import icon from '../assets/orostride-launcher-icon.svg'
import iconSmall from '../assets/orostride-launcher-icon-small.svg'
import iconLight from '../assets/orostride-launcher-icon-light.svg'
import iconSmallLight from '../assets/orostride-launcher-icon-small-light.svg'

/**
 * Icon Orostride Launcher (núi đỏ son với mũi tên trắng — khác icon studio có chữ O). File gốc dựng bằng `npm run branding`
 * — đừng sửa tay file trong assets/. Cỡ ≤ 32px dùng bản đơn giản cho rõ.
 * Ô nền tối ở giao diện tối, ô nền trắng ở giao diện sáng (ô tối trên nền sáng trông như một mảng đen lạc tông).
 */
export function Logo({ size = 18 }: { size?: number }): React.JSX.Element {
  const small = size <= 32
  return (
    <>
      <img src={small ? iconSmall : icon} width={size} height={size} alt="" aria-hidden="true" draggable={false} className="only-dark" />
      <img
        src={small ? iconSmallLight : iconLight}
        width={size}
        height={size}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="only-light drop-shadow-[0_1px_2px_rgba(60,40,30,0.18)]"
      />
    </>
  )
}
