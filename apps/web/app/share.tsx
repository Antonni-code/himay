import type { Item, Shape } from '@himay/map';
import type { Report } from '@himay/schema';
import { useRef, useState } from 'react';
import { useFilm } from './use-film.ts';

const save = (file: File) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
};
/** Phones have a share sheet of their own. */
const canSend = (file: File) => navigator.canShare?.({ files: [file] }) ?? false;

const WORDS = { picture: 'Picture', video: 'Video' } as const;

/** Makes a picture or a video of the result, without anything that leads to a weak spot. */
export function Share({ report, items }: { report: Report; items: Map<string, Item> }) {
  const [shape, setShape] = useState<Shape>('picture');
  const [named, setNamed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { making, make, ratio } = useFilm(canvas, { report, items, shape, named });
  const open = report.findings.some(
    ({ rule, certainty }) => rule === 'exposed-key' && certainty === 'confirmed',
  );
  return (
    <>
      <h2>Share this result</h2>
      <fieldset className="shapes" aria-label="Kind of file">
        {(['picture', 'video'] as const).map((each) => (
          <button key={each} type="button" aria-pressed={shape === each} onClick={() => setShape(each)}>
            {WORDS[each]}
          </button>
        ))}
      </fieldset>
      <canvas
        ref={canvas}
        className="preview"
        style={{ aspectRatio: ratio }}
        role="img"
        aria-label={`Preview of the ${shape}: the map with the biggest findings`}
      />
      <label className="named">
        <input type="checkbox" checked={named} onChange={(event) => setNamed(event.target.checked)} />
        Show the site's name
      </label>
      {named && open && (
        <p className="bad">This tells everyone where to find a secret. Revoke the key first, then share.</p>
      )}
      <div className="acts" aria-live="polite">
        {shape === 'video' && (making.state === 'idle' || making.state === 'failed') && (
          <button type="button" className="act" onClick={() => void make()}>
            {making.state === 'failed' ? 'Try again' : 'Make the video'}
          </button>
        )}
        {making.state === 'busy' && (
          <progress aria-label="Making the video" value={making.share}>
            {Math.round(making.share * 100)}%
          </progress>
        )}
        {making.state === 'made' && (
          <>
            <button type="button" className="act" onClick={() => save(making.file)}>
              Save the {shape}
            </button>
            {canSend(making.file) && (
              <button
                type="button"
                className="act"
                onClick={() => void navigator.share({ files: [making.file] }).catch(() => undefined)}
              >
                Send it
              </button>
            )}
          </>
        )}
        {making.state === 'unable' && <p>This browser cannot make videos. The picture works here.</p>}
        {making.state === 'failed' && <p>The {shape} could not be made.</p>}
      </div>
      <p className="hint">
        File names, addresses and private values are always left out. The {shape} is made on this device and
        uploaded nowhere.
      </p>
    </>
  );
}
