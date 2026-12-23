import CommonLoader from "../components/CommonLoader";
import { useContext } from "react";
import { Link } from "react-router-dom";
import { shopDataContext } from "../context/ShopContext";
import { Grid, Title } from "../boutique/UI";
export default function Wishlist() {
  const { products, wishlist, productsLoading } = useContext(shopDataContext);
  return (
    <main className="v wrap page">
      <Title>Saved looks</Title>
      {!wishlist.length && (
        <p className="note">
          Your favourites will appear here. Tap a heart to save a piece.
        </p>
      )}
      {productsLoading ? (
        <CommonLoader label="Loading saved looks" />
      ) : (
        <Grid saved items={products.filter((p) => wishlist.includes(p._id))} />
      )}
      <Link className="cta center" to="/collections">
        Explore all pieces
      </Link>
    </main>
  );
}
