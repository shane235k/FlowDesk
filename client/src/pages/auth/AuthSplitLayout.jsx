import { useEffect, useState } from 'react';

const SLIDES = [
  {
    quote:
      '"Perfection is achieved, not when there is nothing more to add, but when there is nothing left to take away."',
    author: 'ANTOINE DE SAINT-EXUPÉRY',
  },
  {
    quote:
      '"Plans are nothing; planning is everything. Align every workspace, project, and task in one place."',
    author: 'FLOWDESK WORKSPACE',
  },
  {
    quote:
      '"Clarity drives execution. Track progress across Board, List, Calendar, and Timeline views."',
    author: 'FLOWDESK PLATFORM',
  },
  {
    quote:
      '"Great teams move together with shared visibility, clear ownership, and zero friction."',
    author: 'FLOWDESK TEAMS',
  },
];

/**
 * Split-card authentication layout matching the reference design
 * in FlowDesk's #1868DB (blue) and #FFFFFF (white) theme.
 */
export default function AuthSplitLayout({ title, subtitle, children, footer }) {
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const current = SLIDES[activeSlide];

  return (
    <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center p-4 md:p-6">
      <div className="w-[92vw] md:w-[84vw] max-w-[1400px] min-h-[82vh] grid grid-cols-1 md:grid-cols-2 rounded-[var(--fd-radius-xl)] border border-[var(--fd-border)] bg-[var(--fd-surface)] overflow-hidden shadow-[var(--fd-shadow-modal)]">
        {/* Left Panel: Blue & White Rotating Quote Slider */}
        <div className="bg-[var(--fd-blue)] text-white p-8 md:p-14 flex flex-col justify-between min-h-[340px]">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/logo.png"
              alt="FlowDesk logo"
              className="h-9 w-9 rounded-md object-contain shrink-0"
            />
            <span className="text-base font-semibold tracking-tight text-white">FlowDesk</span>
          </div>

          <div className="my-auto py-10 px-2 md:px-6 text-center space-y-5">
            <p className="text-xl md:text-3xl font-semibold leading-snug text-white">
              {current.quote}
            </p>
            <p className="text-xs font-medium tracking-widest uppercase text-white/80">
              — {current.author}
            </p>
          </div>

          {/* Slider Dots */}
          <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Highlights">
            {SLIDES.map((slide, idx) => {
              const isActive = idx === activeSlide;
              return (
                <button
                  key={slide.author}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setActiveSlide(idx)}
                  className={[
                    'h-2 rounded-full transition-all cursor-pointer',
                    isActive ? 'w-6 bg-white' : 'w-2 bg-white/40 hover:bg-white/70',
                  ].join(' ')}
                />
              );
            })}
          </div>
        </div>

        {/* Right Panel: White Auth Form */}
        <div className="bg-[var(--fd-surface)] p-8 md:p-14 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-semibold text-[var(--fd-text-primary)] tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-[var(--fd-text-secondary)] mt-1.5">
                  {subtitle}
                </p>
              )}
            </div>

            {children}

            {footer && (
              <div className="pt-5 border-t border-[var(--fd-divider)] text-center text-sm text-[var(--fd-text-secondary)]">
                {footer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
