import { Cursor, Nav, Footer, useReveal } from '../components/Chrome';
import { Hero, Ticker } from '../components/Hero';
import Work from '../components/Work';
import { Coursework, Skills, Journey } from '../components/Sections';
import Contact from '../components/Contact';
import { useProjects } from '../lib/data';
import { useAccess } from '../lib/access';

export default function Home() {
  const { projects } = useProjects();
  const access = useAccess();
  useReveal([]);

  return (
    <>
      <Cursor />
      <Nav />
      <main>
        <Hero projects={projects} />
        <Ticker />
        <Work projects={projects} access={access} />
        <Coursework />
        <Skills />
        <Journey />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
