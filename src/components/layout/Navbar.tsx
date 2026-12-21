import { useEffect, useState } from "react";
import Container from "../ui/Container";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
      <Container>
        <div className="nav-inner">
          <div className="nav-logo">
            <img src="/assets/plasmamedia-logo.svg" alt="Plasma Media" />
          </div>

          <ul className="nav-links">
            <li><a href="#tjanster">Tjänster</a></li>
            <li><a href="#process">Process</a></li>
            <li><a href="#case">Case</a></li>
            <li><a href="#about">Om oss</a></li>
          </ul>

          <a href="#contact" className="btn-primary">
Boka strategimöte
</a>
        </div>
      </Container>
    </nav>
  );
}
