import { useContext } from "react";
import { Link } from "react-router-dom";
import { LuUserRound, LuPackage, LuHeart, LuShoppingBag } from "react-icons/lu";
import { Title } from "../boutique/UI";
import { userDataContext } from "../context/UserContext";
import AddressBook from "../components/AddressBook";

export default function Profile() {
  const { user } = useContext(userDataContext);

  return (
    <main className="v wrap page profilePage">
      <Title>My Profile</Title>

      <div className="profileGrid">
        <aside className="vCard profileSummary">
          <div className="profileAvatar">
            <LuUserRound />
          </div>
          <p className="vEyebrow">Vastra Member</p>
          <h2>{user?.name || "Guest"}</h2>
          <p className="profileEmail">{user?.email}</p>

          <div className="profileLinks">
            <Link to="/order">
              <LuPackage /> My Orders
            </Link>
            <Link to="/wishlist">
              <LuHeart /> Saved Looks
            </Link>
            <Link to="/cart">
              <LuShoppingBag /> Shopping Bag
            </Link>
          </div>
        </aside>

        <div className="profileMain">
          <AddressBook user={user} mode="profile" />
        </div>
      </div>
    </main>
  );
}
