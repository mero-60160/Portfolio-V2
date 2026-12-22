import { useEffect, useRef } from 'react';
import { elastic } from './elastic.js';
import { prefersStill } from '../motion.js';

/** Un mot ou un titre dont les lettres s'étirent pour remplir la largeur disponible. */
export default function Elastic({ text, as: Tag = 'span', className = '', fill = false, before = null }) {
  const line = useRef(null);

  useEffect(() => {
    const el = line.current;
    return elastic(el, [...el.children], { fill, still: prefersStill() });
  }, [text, fill]);

  return (
    <Tag className={`elastic ${className}`}>
      <span className="sr">{text}</span>
      {before}
      <span className="elastic__line" ref={line} aria-hidden="true">
        {Array.from(text).map((c, i) => (
          <span key={i}>{c === ' ' ? ' ' : c}</span>
        ))}
      </span>
    </Tag>
  );
}
