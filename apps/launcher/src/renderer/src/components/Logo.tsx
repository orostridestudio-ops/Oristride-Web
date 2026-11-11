import icon from '../assets/orostride-icon.svg'
import iconSmall from '../assets/orostride-icon-small.svg'

/**
 * Icon Orostride Launcher (núi đỏ son với mũi tên trắng trên ô tối — khác icon studio có chữ O). File gốc dựng bằng `npm run build -w @launcher/branding`
 * — đừng sửa tay file trong assets/. Cỡ ≤ 32px dùng bản đơn giản cho rõ.
 */
export function Logo({ size = 18 }: { size?: number }): React.JSX.Element {
  return <img src={size <= 32 ? iconSmall : icon} width={size} height={size} alt="" aria-hidden="true" draggable={false} />
}
