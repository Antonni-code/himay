import { Scanner } from './scanner.tsx';

export default function Page() {
  return (
    <main>
      <p className="name">himay</p>
      <h1>Paste a URL. See what your site is really doing.</h1>
      <Scanner />
    </main>
  );
}
