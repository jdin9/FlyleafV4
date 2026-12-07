"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_SETTINGS,
  artworkArea,
  checkLargeTitleLength,
  checkTextFits,
  computeStack,
  effectiveDpi,
  formatLength,
  initialPlacement,
  largeTitleBox,
  largestFittingSize,
  normalizePlacement,
  panPlacement,
  recenterPlacement,
  shouldSuggestSpineWrap,
  spineLabel,
  validateBooks,
  zoomPlacement,
  type Book,
  type Placement,
  type Product,
  type SpineTextMode,
  type Stack,
  type TextFit,
  type Unit,
} from "@/lib/layout";
import { ArtworkPanel } from "./ArtworkPanel";
import { BooksPanel } from "./BooksPanel";
import { fontByKey, type CoverFont } from "./fonts";
import { measureBlockMm, measureSpineLineMm } from "./measure";
import { Preview, SPINE_TEXT_INSET_MM } from "./Preview";
import { SAMPLE_ARTWORK } from "./sampleArtwork";
import { SPINE_SIZE_RANGE_MM, TITLE_SIZE_RANGE_MM, TextPanel } from "./TextPanel";
import type { Artwork, DesignerBook, TitleSettings } from "./types";

const settings = DEFAULT_SETTINGS;

/** Used in the preview while a measurement is missing or unlikely, so the picture never breaks. */
const FALLBACK_BOOK: Book = { heightMm: 235, spineMm: 30, coverMm: 150 };

let nextBookId = 1;
function makeBook(spineMm: number, heightMm = 235, coverMm = 150): DesignerBook {
  return { id: nextBookId++, heightMm, spineMm, coverMm, isbn: "", customText: "" };
}

/** Starts with the stakeholder's sample set so there's something to play with straight away. */
const STARTING_BOOKS = [42.5, 40, 47.5, 22.5].map((spine) => makeBook(spine));

export function Designer() {
  const [unit, setUnit] = useState<Unit>("mm");
  const [inchesAccepted, setInchesAccepted] = useState(false);
  const [books, setBooks] = useState<DesignerBook[]>(STARTING_BOOKS);
  const [product, setProduct] = useState<Product>("fullCover");
  const [fillColor, setFillColor] = useState("#3a1420");
  const [artwork, setArtwork] = useState<Artwork>(SAMPLE_ARTWORK);
  const [rawPlacement, setRawPlacement] = useState<Placement | null>(null);
  const [lowResAccepted, setLowResAccepted] = useState(false);
  const [spineWrapDismissed, setSpineWrapDismissed] = useState(false);
  const [fontKey, setFontKey] = useState("playfair");
  const [textColor, setTextColor] = useState("#f3e8de");
  const [title, setTitle] = useState<TitleSettings>({ text: "", sizeMm: 12, positionPct: 55 });
  const [spineMode, setSpineMode] = useState<SpineTextMode>("roman");
  const [spineSizeMm, setSpineSizeMm] = useState(7);
  const [titleMessage, setTitleMessage] = useState<string | null>(null);
  const [spineMessage, setSpineMessage] = useState<string | null>(null);
  const [, setFontsLoaded] = useState(0);

  // Re-measure text once the real fonts have downloaded.
  useEffect(() => {
    const refresh = () => setFontsLoaded((count) => count + 1);
    document.fonts.ready.then(refresh);
    document.fonts.addEventListener("loadingdone", refresh);
    return () => document.fonts.removeEventListener("loadingdone", refresh);
  }, []);

  // --- Derived layout ---------------------------------------------------------------------------
  const issues = validateBooks(books);
  const previewBooks: Book[] = books.map((book, index) => {
    const bad = (field: keyof Book) => issues.some((issue) => issue.bookIndex === index && issue.field === field);
    return {
      heightMm: bad("heightMm") ? FALLBACK_BOOK.heightMm : book.heightMm,
      spineMm: bad("spineMm") ? FALLBACK_BOOK.spineMm : book.spineMm,
      coverMm: bad("coverMm") ? FALLBACK_BOOK.coverMm : book.coverMm,
    };
  });
  const stack = computeStack(previewBooks, settings);
  const area = artworkArea(stack, product, settings);
  const placement = rawPlacement
    ? normalizePlacement(rawPlacement, artwork, area, settings)
    : initialPlacement(artwork, area, settings);

  const font = fontByKey(fontKey);
  const dpi = artwork.isSample ? null : effectiveDpi(placement);
  const isLowRes = dpi !== null && dpi < settings.minDpi;
  const suggestSpineWrap =
    !artwork.isSample && product === "fullCover" && !spineWrapDismissed && shouldSuggestSpineWrap(artwork, previewBooks, settings);

  const labelsFor = (mode: SpineTextMode, source: DesignerBook[]) =>
    source.map((book, index) => spineLabel(mode, index, { customText: book.customText }));
  const spineLabels = labelsFor(spineMode, books);

  // --- Text fit rules (block and explain, never trim) ------------------------------------------
  const titleFit = (text: string, sizeMm: number, withFont: CoverFont, withStack: Stack): TextFit => {
    const length = checkLargeTitleLength(text);
    if (!length.fits || text.trim() === "") return length;
    return checkTextFits(measureBlockMm(text, withFont, sizeMm), largeTitleBox(withStack));
  };

  const spineFit = (labels: string[], sizeMm: number, withFont: CoverFont, withStack: Stack): TextFit => {
    for (const [index, label] of labels.entries()) {
      const spine = withStack.spines[index];
      if (!label || !spine) continue;
      const box = { widthMm: spine.spineMm, heightMm: withStack.shortestMm - 2 * SPINE_TEXT_INSET_MM };
      const fit = checkTextFits(measureSpineLineMm(label, withFont, sizeMm), box);
      if (!fit.fits) return { fits: false, reason: `Book ${index + 1}: ${fit.reason}` };
    }
    return { fits: true };
  };

  const fitWarnings: string[] = [];
  const currentTitleFit = titleFit(title.text, title.sizeMm, font, stack);
  if (!currentTitleFit.fits) fitWarnings.push(`Title no longer fits: ${currentTitleFit.reason}`);
  const currentSpineFit = spineFit(spineLabels, spineSizeMm, font, stack);
  if (!currentSpineFit.fits) fitWarnings.push(`Spine text no longer fits. ${currentSpineFit.reason}`);

  // Title position: keep the whole block within the shortest book.
  let titleBlock: { lines: string[]; sizeMm: number; centerYMm: number } | null = null;
  if (title.text.trim() !== "") {
    const height = measureBlockMm(title.text, font, title.sizeMm).heightMm;
    const low = height / 2;
    const high = stack.shortestMm - height / 2;
    const centerYMm = high < low ? stack.shortestMm / 2 : low + ((high - low) * title.positionPct) / 100;
    titleBlock = { lines: title.text.split("\n"), sizeMm: title.sizeMm, centerYMm };
  }

  // --- Handlers ---------------------------------------------------------------------------------
  const updateBook = (id: number, change: Partial<DesignerBook>) =>
    setBooks((current) => current.map((book) => (book.id === id ? { ...book, ...change } : book)));

  const addBook = () =>
    setBooks((current) => {
      const last = current[current.length - 1];
      return [...current, makeBook(last?.spineMm || 30, last?.heightMm || 235, last?.coverMm || 150)];
    });

  const removeBook = (id: number) => setBooks((current) => (current.length > 1 ? current.filter((book) => book.id !== id) : current));

  const moveBook = (id: number, direction: -1 | 1) =>
    setBooks((current) => {
      const index = current.findIndex((book) => book.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const changeArtwork = (next: Artwork) => {
    if (!artwork.isSample) URL.revokeObjectURL(artwork.url);
    setArtwork(next);
    setRawPlacement(null);
    setLowResAccepted(false);
    setSpineWrapDismissed(false);
  };

  const areaCenter = { xMm: (area.left + area.right) / 2, yMm: (area.bottom + area.top) / 2 };

  const changeTitleText = (text: string) => {
    const fit = titleFit(text, title.sizeMm, font, stack);
    if (fit.fits) {
      setTitle((current) => ({ ...current, text }));
      setTitleMessage(null);
    } else {
      setTitleMessage(fit.reason);
    }
  };

  const changeTitleSize = (sizeMm: number) => {
    if (titleFit(title.text, sizeMm, font, stack).fits) {
      setTitle((current) => ({ ...current, sizeMm }));
      setTitleMessage(null);
      return;
    }
    const largest = largestFittingSize(
      (size) => measureBlockMm(title.text, font, size),
      largeTitleBox(stack),
      TITLE_SIZE_RANGE_MM.min,
      sizeMm,
    );
    if (largest !== null) setTitle((current) => ({ ...current, sizeMm: largest }));
    setTitleMessage("That's the largest size that fits across the spines and within the shortest book.");
  };

  const changeFont = (key: string) => {
    const nextFont = fontByKey(key);
    const titleResult = titleFit(title.text, title.sizeMm, nextFont, stack);
    const spineResult = spineFit(spineLabels, spineSizeMm, nextFont, stack);
    if (!titleResult.fits) return setTitleMessage(`${nextFont.label} is wider, so the title wouldn't fit. Make the title smaller first.`);
    if (!spineResult.fits) return setSpineMessage(`${nextFont.label} is wider, so the spine text wouldn't fit. ${spineResult.reason}`);
    setFontKey(key);
    setTitleMessage(null);
    setSpineMessage(null);
  };

  const changeSpineMode = (mode: SpineTextMode) => {
    const fit = spineFit(labelsFor(mode, books), spineSizeMm, font, stack);
    if (!fit.fits) return setSpineMessage(fit.reason);
    setSpineMode(mode);
    setSpineMessage(null);
  };

  const changeSpineCustomText = (id: number, text: string) => {
    const nextBooks = books.map((book) => (book.id === id ? { ...book, customText: text } : book));
    const fit = spineFit(labelsFor(spineMode, nextBooks), spineSizeMm, font, stack);
    if (!fit.fits) return setSpineMessage(fit.reason);
    setBooks(nextBooks);
    setSpineMessage(null);
  };

  const changeSpineSize = (sizeMm: number) => {
    if (spineFit(spineLabels, sizeMm, font, stack).fits) {
      setSpineSizeMm(sizeMm);
      setSpineMessage(null);
      return;
    }
    let size = sizeMm;
    while (size > SPINE_SIZE_RANGE_MM.min && !spineFit(spineLabels, size, font, stack).fits) size -= 0.25;
    if (spineFit(spineLabels, size, font, stack).fits) setSpineSizeMm(size);
    setSpineMessage("That's the largest size that fits on every spine.");
  };

  // --- Order readiness --------------------------------------------------------------------------
  const checklist = [
    { ok: issues.length === 0, label: "All book measurements entered" },
    ...(unit === "in" ? [{ ok: inchesAccepted, label: "Inches risk accepted" }] : []),
    { ok: !artwork.isSample, label: "Your own artwork uploaded" },
    ...(isLowRes ? [{ ok: lowResAccepted, label: "Print sharpness warning accepted" }] : []),
    { ok: fitWarnings.length === 0, label: "All text fits" },
  ];
  const ready = checklist.every((item) => item.ok);

  const orderSummary = (
    <div className="border border-line bg-coal/60 p-5">
      <h2 className="font-display text-xl">Ready to order?</h2>
      <ul className="mt-3 flex flex-col gap-1 text-sm">
        {checklist.map((item) => (
          <li key={item.label} className={item.ok ? "text-bone" : "text-ash"}>
            <span className={item.ok ? "text-fold" : "text-brass"}>{item.ok ? "✓" : "○"}</span> {item.label}
          </li>
        ))}
      </ul>
      <button type="button" disabled className="mt-4 w-full bg-brass px-4 py-3 text-night opacity-50">
        {ready ? "Save & order — coming soon" : "Finish the steps above to order"}
      </button>
      <p className="mt-2 text-xs text-ash">Saving and checkout arrive in the next updates.</p>
    </div>
  );

  return (
    <main className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-8 lg:grid-cols-[400px_minmax(0,1fr)] lg:px-6">
      <div className="order-1 flex flex-col gap-4 lg:order-2 lg:sticky lg:top-6 lg:self-start">
        <div className="h-[34vh] border border-line bg-night sm:h-[45vh] lg:h-[62vh]">
          <Preview
            stack={stack}
            area={area}
            product={product}
            settings={settings}
            artwork={artwork}
            placement={placement}
            font={font}
            textColor={textColor}
            title={titleBlock}
            spineLabels={spineLabels}
            spineSizeMm={spineSizeMm}
            onPan={(dx, dy) => setRawPlacement(panPlacement(placement, dx, dy, artwork, area, settings))}
            onZoom={(factor, anchor) => setRawPlacement(zoomPlacement(placement, factor, anchor, artwork, area, settings))}
          />
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-xs text-ash">
          <span>
            {books.length} {books.length === 1 ? "book" : "books"} · {formatLength(stack.rowWidthMm, unit)} wide on the shelf · tallest{" "}
            {formatLength(stack.tallestMm, unit)}
          </span>
          <span>Green lines show the folds. Greyed areas won&rsquo;t be printed.</span>
        </div>

        <div className="hidden lg:block">{orderSummary}</div>
      </div>

      <div className="order-2 flex flex-col gap-4 lg:order-1">
        <BooksPanel
          books={books}
          issues={issues}
          unit={unit}
          inchesAccepted={inchesAccepted}
          product={product}
          onUnitChange={setUnit}
          onInchesAcceptedChange={setInchesAccepted}
          onBookChange={updateBook}
          onAddBook={addBook}
          onRemoveBook={removeBook}
          onMoveBook={moveBook}
        />
        <ArtworkPanel
          product={product}
          artwork={artwork}
          fillColor={fillColor}
          dpi={dpi}
          minDpi={settings.minDpi}
          lowResAccepted={lowResAccepted}
          suggestSpineWrap={suggestSpineWrap}
          onProductChange={setProduct}
          onFillColorChange={setFillColor}
          onArtworkChange={changeArtwork}
          onLowResAcceptedChange={setLowResAccepted}
          onDismissSpineWrapSuggestion={() => setSpineWrapDismissed(true)}
          onRecenter={() => setRawPlacement(recenterPlacement(placement, artwork, area, settings))}
          onZoom={(factor) => setRawPlacement(zoomPlacement(placement, factor, areaCenter, artwork, area, settings))}
        />
        <TextPanel
          fontKey={fontKey}
          textColor={textColor}
          title={title}
          spineMode={spineMode}
          spineSizeMm={spineSizeMm}
          books={books}
          titleMessage={titleMessage}
          spineMessage={spineMessage}
          fitWarnings={fitWarnings}
          onFontChange={changeFont}
          onTextColorChange={setTextColor}
          onTitleTextChange={changeTitleText}
          onTitleSizeChange={changeTitleSize}
          onTitlePositionChange={(positionPct) => setTitle((current) => ({ ...current, positionPct }))}
          onSpineModeChange={changeSpineMode}
          onSpineSizeChange={changeSpineSize}
          onSpineCustomTextChange={changeSpineCustomText}
        />
      </div>

      <div className="order-3 lg:hidden">{orderSummary}</div>
    </main>
  );
}
