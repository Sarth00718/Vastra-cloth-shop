import { useContext } from "react";
import { shopDataContext } from "../context/ShopContext";
import { Link, useLocation } from "react-router-dom";
import { Lotus, collection } from "../boutique/UI";
import { preview } from "../boutique/catalog";
export default function Footer() {
  const loc = useLocation();
  const { content } = useContext(shopDataContext);
  if (!content) return null;
  if (loc.pathname === "/")
    return (
      <footer className="heritageFoot">
        <div className="wrap">
          <div>
            <Link className="logo" to="/">
              <Lotus />
              {content.brand}
            </Link>
            <p>{content.description}</p>
            <Link to="/about">Our story</Link>
          </div>
          <div>
            <h2>Shop collections</h2>
            <Link to="/collections">All collections</Link>
            {content.menus
              .filter((m) => m.dropdown && m.href !== "/collections")
              .map(({ label: t, href }) => (
                <Link key={t} to={href}>
                  {t}
                </Link>
              ))}
          </div>
          <div>
            <h2>Customer support</h2>
            <Link to="/contact">Contact us</Link>
            <Link to="/privacy-policy">Privacy policy</Link>
            {content.support && (
              <a href={"mailto:" + content.support}>{content.support}</a>
            )}
          </div>
          <div>
            <h2>My account</h2>
            {!preview && <Link to="/profile">My profile &amp; addresses</Link>}
            {!preview && <Link to="/order">My orders</Link>}
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/cart">Shopping bag</Link>
          </div>
          <div>
            <span>
              {content.brand} &copy; {new Date().getFullYear()}
            </span>
            <span>{preview ? "Lookbook preview" : content.payments}</span>
          </div>
        </div>
      </footer>
    );
  return (
    <footer className="foot">
      <Link className="logo" to="/">
        <Lotus />
        {content.brand}
      </Link>
      {content.menus
        .filter((m) => m.dropdown && m.href !== "/collections")
        .map(({ label: t, href }) => (
          <Link key={t} to={href}>
            {t}
          </Link>
        ))}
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
          <Link to="/profile">Profile</Link>
          <Link to="/order">Orders</Link>
        </>
      )}
    </footer>
  );
}
