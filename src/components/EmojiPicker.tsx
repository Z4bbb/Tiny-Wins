const SUGGESTIONS = [
  ['🌱', 'Seedling'],
  ['☀️', 'Sun'],
  ['☕', 'Coffee'],
  ['📚', 'Books'],
  ['🏃', 'Running'],
  ['🍳', 'Cooking'],
  ['💛', 'Heart'],
  ['🎉', 'Celebration'],
] as const;

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u;

/** The most recently typed emoji, as one whole character; anything else is ignored. */
export function lastEmoji(text: string): string {
  const characters = Array.from(new Intl.Segmenter().segment(text), (s) => s.segment);
  return characters.reverse().find((c) => EMOJI.test(c)) ?? '';
}

export function EmojiPicker({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  const custom = value && !SUGGESTIONS.some(([emoji]) => emoji === value) ? value : '';

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">
        Emoji <span className="text-soft font-normal">(optional)</span>
      </legend>
      <div className="grid grid-cols-[repeat(5,2.75rem)] gap-1.5">
        {SUGGESTIONS.map(([emoji, name]) => (
          <button
            key={emoji}
            type="button"
            aria-label={name}
            aria-pressed={value === emoji}
            onClick={() => onChange(value === emoji ? '' : emoji)}
            className="hover:bg-tint aria-pressed:border-moss aria-pressed:bg-tint size-11 rounded-full border border-transparent text-xl"
          >
            {emoji}
          </button>
        ))}
        <input
          type="text"
          value={custom}
          onChange={(event) => onChange(lastEmoji(event.target.value))}
          aria-label="Other emoji"
          placeholder="Other"
          autoComplete="off"
          className="border-field placeholder:text-soft col-span-2 h-11 w-full min-w-0 rounded-full border border-dashed text-center text-base placeholder:text-xs"
        />
      </div>
    </fieldset>
  );
}
