import { Link } from "react-router-dom";
import town from "../../assets/images/town.png";

export default function PublicPage({ title, accent, intro, children }) {
  return (
    <article className="public-page wrap">
      <div className="public-intro">
        <div>
          <h1>
            {title}
            {title && " "}
            <span>{accent}</span>
          </h1>
          <p>{intro}</p>
        </div>
        <img src={town} width="1983" height="793" alt="" />
      </div>
      {children}
    </article>
  );
}

export function Chapters({ sections }) {
  return (
    <div className="reading">
      <aside aria-label="On this page">
        <p>On this page</p>
        {sections.map(([id, heading]) => (
          <Link key={id} to={"#" + id}>
            {heading}
          </Link>
        ))}
      </aside>
      <div className="chapters">
        {sections.map(([id, heading, body]) => (
          <section key={id} id={id} tabIndex={-1}>
            <h2>{heading}</h2>
            {body}
          </section>
        ))}
      </div>
    </div>
  );
}
