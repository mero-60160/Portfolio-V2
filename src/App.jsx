import Dock from './components/Dock';
import Matter from './components/Matter';
import Contact from './sections/Contact';
import Hero from './sections/Hero';
import Path from './sections/Path';
import Profile from './sections/Profile';
import Projects from './sections/Projects';
import Tools from './sections/Tools';
import World from './sections/World';

export default function App() {
  return (
    <>
      <a className="skip" href="#profil">
        Aller au contenu
      </a>
      <Matter />
      <main>
        <Hero />
        <Profile />
        <Projects />
        <Path />
        <Tools />
        <World />
        <Contact />
      </main>
      <Dock />
    </>
  );
}
