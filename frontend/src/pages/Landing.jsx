// The public page that introduces GitContext to visitors who are not logged in
import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import codeMap from "../assets/code-map.png";
import codeSource from "../assets/code-map-source.png";
import techStack from "../assets/tech-stack-areas.png";
import { useAuth } from "../hooks/useAuth.js";
import { startLogin } from "../services/auth.service.js";
import "../landing.css";

const REPOSITORY_URL = "https://github.com/lalit71718-bit/gitcontext";

const TOURS = [
  {
    id: "map",
    label: "Code Map",
    title: "See the whole project as a picture",
    text: "Folders, files, classes and functions become boxes. Lines show imports and calls, read from the code by a parser, not guessed by AI. Currently for JavaScript, JSX and TypeScript.",
    image: codeMap,
    alt: "Code Map showing folders and files joined by lines",
  },
  {
    id: "source",
    label: "Map to source",
    title: "Jump between the diagram and the code",
    text: "Click a box to read its source with the function highlighted. Click a line of code to find its box. Search finds a file or function by name.",
    image: codeSource,
    alt: "A selected function in the map next to its highlighted source code",
  },
  {
    id: "stack",
    label: "Tech stack",
    title: "Learn which technology lives where",
    text: "Browse by frontend, backend, database, AI, DevOps and testing. See the files that use each technology and ask for a short AI explanation.",
    image: techStack,
    alt: "The Frontend area with its technologies and an explanation",
  },
];

const FEATURES = [
  ["send", "Ask in plain English", "Ask how something works and get an answer based on your own repository."],
  ["search", "Answers with sources", "Each answer lists the files and line numbers it was given, so you can check it."],
  ["shield", "Bug review", "Ask for a review and get suggested fixes. They are not applied or tested for you."],
  ["analysis", "Code Analysis", "Count and filter files, functions, imports and calls. No AI is used for this."],
  ["map", "Interactive Code Map", "Drill into folders and follow the connections between parts of your code."],
  ["folder", "Connect GitHub", "Sign in, choose a repository, index it and start asking."],
];

const STEPS = [
  ["Sign in", "Log in with GitHub. GitContext never sees your password."],
  ["Index", "Choose a repository. Its code is split into small pieces that can be searched."],
  ["Ask", "The most relevant pieces are found and sent to the AI with your question."],
  ["Verify", "Read the answer, open the cited lines and test any suggested fix."],
];

const QUESTIONS = [
  ["Is it free?", "Yes. This is a learning project running on free hosting, so the first request after a pause can take about a minute."],
  ["Will it change my code?", "No. It only suggests. You decide what to change, and you should test it."],
  ["What happens to my code?", "The app stores an index of the repository you choose. Pieces related to your question are sent to the AI provider. On Gemini's free tier, Google may use that content to improve its products, so avoid confidential code."],
  ["What access does GitHub login ask for?", "Access to your profile, email and repositories, including private ones, so that you can choose which repository to index."],
  ["Which repositories work best?", "Small ones. Large repositories may be too much for the free servers."],
];

export default function Landing() {
  const { user } = useAuth();
  const [tourId, setTourId] = useState(TOURS[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tour = TOURS.find((item) => item.id === tourId);

  async function signIn() {
    setBusy(true);
    setError("");
    try {
      await startLogin("github");
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  // A logged-in visitor goes to the app. Everyone else starts the GitHub login.
  const start = (label) =>
    user ? (
      <Link className="lp-button" to="/">Open the app</Link>
    ) : (
      <button className="lp-button" disabled={busy} onClick={signIn}>{busy ? "Connecting…" : label}</button>
    );

  return (
    <div className="landing">
      <header className="lp-header">
        <a className="lp-brand" href="#top">GitContext</a>
        <nav aria-label="Page sections">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
        </nav>
        {!user && <Link className="lp-button outline" to="/login">Log in</Link>}
        {start("Get started free")}
      </header>

      <main id="top">
        <section className="lp-hero">
          <p className="lp-eyebrow">AI developer copilot</p>
          <h1>Understand your code, explore it, and fix it with sources<span>.</span></h1>
          <p className="lp-lead">
            GitContext reads your GitHub repository, answers questions about it and shows how its parts connect.
          </p>
          <div className="lp-actions">
            {start("Continue with GitHub")}
            <a className="lp-button outline" href="#features">See the features</a>
          </div>
          {error && <p className="lp-error" role="alert">{error}</p>}
        </section>

        <section className="lp-section" id="features">
          <h2>Take a look inside</h2>
          <div className="lp-tabs">
            {TOURS.map((item) => (
              <button key={item.id} className={item.id === tourId ? "on" : ""} aria-pressed={item.id === tourId} onClick={() => setTourId(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <h3>{tour.title}</h3>
          <p className="lp-lead">{tour.text}</p>
          <a href={tour.image} target="_blank" rel="noreferrer">
            <img className="lp-shot" src={tour.image} alt={tour.alt} />
          </a>
        </section>

        <section className="lp-section tinted">
          <h2>Everything in one place</h2>
          <ul className="lp-grid">
            {FEATURES.map(([icon, title, text]) => (
              <li key={title}>
                <Icon name={icon} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="lp-section">
          <h2>An example answer</h2>
          <div className="lp-example">
            <p className="lp-question">Is there a bug in how the cart total is calculated?</p>
            <p>Yes. The loop uses <code>&lt;=</code>, so it reads one item past the end of the list [1]. Use <code>&lt;</code> instead.</p>
            <pre><code>for (let i = 0; i &lt; items.length; i++) {"{"}</code></pre>
            <p className="lp-source">[1] cart.js, lines 1–11</p>
          </div>
          <p className="lp-note">Shortened from a test on a practice file that contains this bug on purpose.</p>
        </section>

        <section className="lp-section tinted" id="how">
          <h2>How it works</h2>
          <ol className="lp-grid steps">
            {STEPS.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-section narrow" id="faq">
          <h2>Questions</h2>
          {QUESTIONS.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>

        <section className="lp-section lp-final">
          <h2>Ready to understand your repository?</h2>
          <div className="lp-actions">{start("Get started free")}</div>
          {error && <p className="lp-error">{error}</p>}
        </section>
      </main>

      <footer className="lp-footer">
        <span>GitContext, a learning project</span>
        <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">Source code on GitHub</a>
      </footer>
    </div>
  );
}
