import { Link } from "react-router-dom";
import { Lotus, collection } from "../boutique/UI";
import { preview } from "../boutique/catalog";
export default function Footer() {
  return (
    <footer className="foot">
      <Link className="logo" to="/">
        <Lotus />
        VASTRA
      </Link>
      <Link to={collection()}>All collections</Link>
      <Link to="/about">Our story</Link>
      <Link to="/wishlist">Wishlist</Link>
      <Link to="/cart">Shopping bag</Link>
      {preview ? (
        <small>Lookbook preview · No live sales</small>
      ) : (
        <>
          <Link to="/contact">Contact</Link>
          <Link to="/privacy-policy">Privacy</Link>
          <Link to="/order">Orders</Link>
        </>
      )}
    </footer>
  );
}
