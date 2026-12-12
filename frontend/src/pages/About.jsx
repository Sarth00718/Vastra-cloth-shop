import { photo } from "../boutique/catalog";
import { Link } from "react-router-dom";
export default function About() {
  return (
    <main className="v page wrap detail">
      <img src={photo(3)} alt="Weaver working at a handloom" />
      <section>
        <div className="kicker">Our story</div>
        <h1>Vastra</h1>
        <p>
          Vastra means cloth. Our edits celebrate the many ways a garment
          becomes part of an occasion, from the first fold of a saree to the
          last button on a wedding sherwani.
        </p>
        <Link className="cta" to="/collections">
          Browse the collection
        </Link>
      </section>
    </main>
  );
}
