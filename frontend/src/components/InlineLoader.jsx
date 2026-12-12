import { Lotus } from "../boutique/UI";

export default function InlineLoader({ children, className = "" }) {
  return (
    <span role="status" className={`vastra-inline ${className}`}>
      <Lotus />
      {children}
    </span>
  );
}
