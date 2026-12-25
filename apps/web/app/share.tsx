import type { Item, Shape } from '@himay/map';
import type { Report } from '@himay/schema';
import { useEffect, useRef, useState } from 'react';
import { useFilm } from './use-film.ts';

const save = (file: File) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
};
/** Phones have a share sheet of their own, and so do some computers. */
const canSend = (file: File) => navigator.canShare?.({ files: [file] }) ?? false;

const WORDS = { picture: 'Picture', video: 'Video' } as const;

/** Makes a picture or a video of the result, without anything that leads to a weak spot. */
export function Share({ report, items }: { report: Report; items: Map<string, Item> }) {
  const [shape, setShape] = useState<Shape>('picture');
  const [named, setNamed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { making, again, ratio } = useFilm(canvas, { report, items, shape, named });
  const open = report.findings.some(
    ({ rule, certainty }) => rule === 'exposed-key' && certainty === 'confirmed',
  );
  const file = making.state === 'made' ? making.file : null;
  const film = file && shape === 'video' ? file : null;
  return (
    <div className="share">
      <h2>Share this result</h2>
      <fieldset className="shapes" aria-label="Kind of file">
        {(['picture', 'video'] as const).map((each) => (
          <button key={each} type="button" aria-pressed={shape === each} onClick={() => setShape(each)}>
            {WORDS[each]}
          </button>
        ))}
      </fieldset>
      <div className="preview" style={{ aspectRatio: ratio }}>
        <canvas
          ref={canvas}
          hidden={film !== null}
          role="img"
          aria-label={`Preview of the ${shape}: the map with the biggest findings`}
        />
        {film && <Player file={film} />}
      </div>
      <label className="named">
        <input type="checkbox" checked={named} onChange={(event) => setNamed(event.target.checked)} />
        Show the site’s name
      </label>
      {named && open && (
        <p className="bad">This tells everyone where to find a secret. Revoke the key first, then share.</p>
      )}
      <div className="acts" aria-live={making.state === 'busy' ? 'off' : 'polite'}>
        {making.state === 'busy' && shape === 'video' && (
          <>
            <p>Making the video…</p>
            <progress aria-label="Making the video" value={making.share}>
              {Math.round(making.share * 100)}%
            </progress>
          </>
        )}
        {file && <Ready key={file.name + file.size} file={file} shape={shape} />}
        {making.state === 'unable' && (
          <p>This browser cannot make videos. The picture works here, or open Himay in a newer browser.</p>
        )}
        {making.state === 'failed' && (
          <>
            <p>The {shape} could not be made. Closing other tabs can help.</p>
            <button type="button" className="main" onClick={again}>
              Try again
            </button>
          </>
        )}
      </div>
      <p className="hint">No file names, addresses or private values are in it. It is made on this device.</p>
    </div>
  );
}

/** Plays the finished file itself, so what someone sees is what they send. */
function Player({ file }: { file: File }) {
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setAddress(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <video
      src={address}
      controls
      loop
      muted
      playsInline
      autoPlay={!calm}
      aria-label="The finished video: the map comes apart, then the biggest findings"
    />
  );
}

function Ready({ file, shape }: { file: File; shape: Shape }) {
  const [said, setSaid] = useState('');
  const send = () =>
    navigator.share({ files: [file] }).catch((problem: Error) => {
      // Closing the window of the system is an answer, not a problem.
      if (problem.name !== 'AbortError')
        setSaid('This browser would not hand it over. Save it, then attach the file.');
    });
  const copy = () =>
    navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]).then(
      () => setSaid('Copied. Paste it into a message.'),
      () => setSaid('The browser did not allow copying. Save it instead.'),
    );
  return (
    <>
      <button
        type="button"
        className="main"
        onClick={() => {
          save(file);
          setSaid('Saved to your downloads.');
        }}
      >
        Save the {shape}
      </button>
      {shape === 'picture' && 'ClipboardItem' in window && (
        <button type="button" className="act" onClick={copy}>
          Copy
        </button>
      )}
      {canSend(file) && (
        <button type="button" className="act" onClick={() => void send()}>
          Send
        </button>
      )}
      {said && <p>{said}</p>}
    </>
  );
}
