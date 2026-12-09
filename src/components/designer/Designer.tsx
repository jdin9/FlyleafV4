"use client";

import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEFAULT_SAVED_DESIGN,
  SPINE_EDGE_MM,
  SPINE_TEXT_INSET_MM,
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
  spineTextBox,
  spineTextLine,
  titleCenter,
  shrinkToFit,
  findProtectedNames,
  readSavedDesign,
  validateBooks,
  viewArea,
  zoomPlacement,
  type Arrangement,
  type SiteSettings,
  type Book,
  type PlacedSpine,
  type PrintDesign,
  type SavedDesign,
  type Placement,
  type Product,
  type SpineTextDirection,
  type SpineTextMode,
  type SpineTextAnchor,
  type TextAlign,
  type Stack,
  type TextFit,
  type Unit,
} from "@/lib/layout";
import { ArtworkPanel } from "./ArtworkPanel";
import { downloadPicture, uploadPicture } from "./artworkStorage";
import { BooksPanel } from "./BooksPanel";
import { CheckoutPanel } from "./CheckoutPanel";
import { fontByKey, type CoverFont } from "./fonts";
import { measureSpineTextMm, measureTitleMm } from "./measure";
import { Preview } from "./Preview";
import { ProofDownload } from "./ProofDownload";
import { SaveBar, type SaveResult } from "./SaveBar";
import { SAMPLE_ARTWORK } from "./sampleArtwork";
import { SheetPreviews } from "./SheetPreviews";
import { SPINE_SIZE_RANGE_MM, TITLE_SIZE_RANGE_MM, TextBar } from "./TextBar";
import type { Artwork, DesignerBook, TitleBlock, TitleSettings } from "./types";
import { Segmented } from "./ui";


/** Used in the preview while a measurement is missing or unlikely, so the picture never breaks. */
const FALLBACK_BOOK: Book = { heightMm: 235, spineMm: 30, coverMm: 150 };

let nextBookId = 1;
function makeBook(spineMm: number, heightMm = 235, coverMm = 150, isbn = "", customText = ""): DesignerBook {
  return { id: nextBookId++, heightMm, spineMm, coverMm, isbn, customText };
}

/** A new design starts as the stakeholder's sample set, so there's something to play with straight away. */
const START = DEFAULT_SAVED_DESIGN;
const STARTING_BOOKS = START.books.map((book) => makeBook(book.spineMm, book.heightMm, book.coverMm));

/** `siteSettings` are the admin's paper sizes, prices and layout rules, read on the server. */
export function Designer({ siteSettings }: { siteSettings: SiteSettings }) {
  const settings = siteSettings.layout;
  const [unit, setUnit] = useState<Unit>(START.unit);
  const [inchesAccepted, setInchesAccepted] = useState(START.inchesAccepted);
  const [books, setBooks] = useState<DesignerBook[]>(STARTING_BOOKS);
  const [product, setProduct] = useState<Product>(START.product);
  const [artwork, setArtwork] = useState<Artwork>(SAMPLE_ARTWORK);
  const [rawPlacement, setRawPlacement] = useState<Placement | null>(null);
  const [lowResAccepted, setLowResAccepted] = useState(START.lowResAccepted);
  const [spineWrapDismissed, setSpineWrapDismissed] = useState(false);
  const [fontKey, setFontKey] = useState(START.fontKey);
  const [textColor, setTextColor] = useState(START.textColor);
  const [title, setTitle] = useState<TitleSettings>(START.title);
  const [spineMode, setSpineMode] = useState<SpineTextMode>(START.spine.mode);
  const [spineSizeMm, setSpineSizeMm] = useState(START.spine.sizeMm);
  const [spineDirection, setSpineDirection] = useState<SpineTextDirection>(START.spine.direction);
  const [spineAlign, setSpineAlign] = useState<TextAlign>(START.spine.align);
  const [arrangement, setArrangement] = useState<Arrangement>(START.arrangement);
  const [uploading, setUploading] = useState(false);
  const [textBorder, setTextBorder] = useState(START.textBorder);
  const [borderColor, setBorderColor] = useState(START.borderColor);
  const [coverColor, setCoverColor] = useState(START.coverColor);
  const [spineAnchor, setSpineAnchor] = useState<SpineTextAnchor>(START.spine.anchor);
  const [spinePositionPct, setSpinePositionPct] = useState(START.spine.positionPct);
  // The saved design being edited (null = new), and opening one from "My designs".
  const [current, setCurrent] = useState<{ id: string; name: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const [customTextMessage, setCustomTextMessage] = useState<{ id: number; text: string } | null>(null);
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
  const stack = computeStack(previewBooks, settings, arrangement);
  const area = viewArea(stack, product, settings);
  const placement = rawPlacement
    ? normalizePlacement(rawPlacement, artwork, area, settings)
    : initialPlacement(artwork, area, settings);

  const font = fontByKey(fontKey);
  const dpi = artwork.isSample ? null : effectiveDpi(placement);
  const isLowRes = dpi !== null && dpi < settings.minDpi;
  const suggestSpineWrap =
    !artwork.isSample && product === "fullCover" && !spineWrapDismissed && shouldSuggestSpineWrap(artwork, previewBooks, settings, arrangement);

  const labelsFor = (mode: SpineTextMode, source: DesignerBook[]) =>
    source.map((book, index) => spineLabel(mode, index, { customText: book.customText }));
  const spineLabels = labelsFor(spineMode, books);

  // --- Text fit rules (block and explain, never trim) ------------------------------------------
  const titleFit = (text: string, sizeMm: number, withFont: CoverFont, withStack: Stack): TextFit => {
    const length = checkLargeTitleLength(text);
    if (!length.fits || text.trim() === "") return length;
    const box = largeTitleBox(withStack);
    return checkTextFits(measureTitleMm(text, withFont, sizeMm, box.widthMm).box, box);
  };

  /** Room for spine text on one spine, keeping it off the spine's edges. */
  const spineSpace = (spine: PlacedSpine, withStack: Stack) => {
    const box = spineTextBox(spine, withStack, SPINE_TEXT_INSET_MM);
    return { widthMm: box.widthMm - 2 * SPINE_EDGE_MM, heightMm: box.heightMm };
  };

  const spineFit = (
    labels: string[],
    sizeMm: number,
    withFont: CoverFont,
    withStack: Stack,
    direction: SpineTextDirection = spineDirection,
  ): TextFit => {
    for (const [index, label] of labels.entries()) {
      const spine = withStack.spines[index];
      if (!label || !spine) continue;
      const box = spineTextBox(spine, withStack, SPINE_TEXT_INSET_MM);
      const measured = measureSpineTextMm(label, withFont, sizeMm, direction, spineSpace(spine, withStack));
      if (!measured.lines) {
        return {
          fits: false,
          reason: `Book ${index + 1}: even at the smallest size, spine text must fit on 3 lines with every word fitting. Try shorter text.`,
        };
      }
      const fit = checkTextFits(measured.box, box);
      if (!fit.fits) return { fits: false, reason: `Book ${index + 1}: ${fit.reason}` };
    }
    return { fits: true };
  };

  // Text shrinks itself when the books, font or layout leave less room, and grows back (up to the
  // chosen size) when there's room again. Only text too long to fit at the smallest size is flagged.
  const fittedTitleSize = (withFont: CoverFont, withStack: Stack, text = title.text) =>
    shrinkToFit((size) => titleFit(text, size, withFont, withStack).fits, title.sizeMm, TITLE_SIZE_RANGE_MM.min);
  const fittedSpineSize = (labels: string[], withFont: CoverFont, withStack: Stack, direction: SpineTextDirection = spineDirection) =>
    shrinkToFit((size) => spineFit(labels, size, withFont, withStack, direction).fits, spineSizeMm, SPINE_SIZE_RANGE_MM.min);
  const titleSize = fittedTitleSize(font, stack) ?? TITLE_SIZE_RANGE_MM.min;
  const spineSize = fittedSpineSize(spineLabels, font, stack) ?? SPINE_SIZE_RANGE_MM.min;
  const shrinkNotes = [
    ...(title.text.trim() !== "" && titleSize < title.sizeMm ? ["The title was made smaller to fit these books."] : []),
    ...(spineLabels.some(Boolean) && spineSize < spineSizeMm ? ["The spine text was made smaller to fit these books."] : []),
  ];

  const fitWarnings: string[] = [];
  const currentTitleFit = titleFit(title.text, titleSize, font, stack);
  if (!currentTitleFit.fits) fitWarnings.push(`Title no longer fits: ${currentTitleFit.reason}`);
  const currentSpineFit = spineFit(spineLabels, spineSize, font, stack);
  if (!currentSpineFit.fits) fitWarnings.push(`Spine text no longer fits. ${currentSpineFit.reason}`);

  // Title position: keep the whole block within the band every book shares.
  let titleBlock: TitleBlock | null = null;
  if (title.text.trim() !== "") {
    const measured = measureTitleMm(title.text, font, titleSize, largeTitleBox(stack).widthMm);
    const lines = measured.lines ?? title.text.split("\n");
    titleBlock = {
      lines,
      sizeMm: titleSize,
      center: titleCenter(stack, measured.lines ? measured.box : { widthMm: 0, heightMm: 0 }, title.positionPct, title.rowAlign),
      widthMm: measured.lines ? measured.box.widthMm : 0,
      align: title.align,
    };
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
    if (!artwork.isSample) {
      URL.revokeObjectURL(artwork.url);
      if (artwork.previewUrl !== artwork.url) URL.revokeObjectURL(artwork.previewUrl);
    }
    setArtwork(next);
    setRawPlacement(null);
    setLowResAccepted(false);
    setSpineWrapDismissed(false);
  };

  /** Applies a saved design to every control. `picture` is its reopened artwork, or null for the sample. */
  const applySaved = (saved: SavedDesign, picture: Artwork | null) => {
    if (!artwork.isSample) {
      URL.revokeObjectURL(artwork.url);
      if (artwork.previewUrl !== artwork.url) URL.revokeObjectURL(artwork.previewUrl);
    }
    setUnit(saved.unit);
    setInchesAccepted(saved.inchesAccepted);
    setBooks(saved.books.map((book) => makeBook(book.spineMm, book.heightMm, book.coverMm, book.isbn, book.customText)));
    setProduct(saved.product);
    setArrangement(saved.arrangement);
    setArtwork(picture ?? SAMPLE_ARTWORK);
    setRawPlacement(picture ? saved.placement : null);
    setLowResAccepted(saved.lowResAccepted);
    setSpineWrapDismissed(false);
    setFontKey(fontByKey(saved.fontKey).key);
    setTextColor(saved.textColor);
    setTitle(saved.title);
    setSpineMode(saved.spine.mode);
    setSpineSizeMm(saved.spine.sizeMm);
    setSpineDirection(saved.spine.direction);
    setSpineAlign(saved.spine.align);
    setSpineAnchor(saved.spine.anchor);
    setSpinePositionPct(saved.spine.positionPct);
    setTextBorder(saved.textBorder);
    setBorderColor(saved.borderColor);
    setCoverColor(saved.coverColor);
    setTitleMessage(null);
    setSpineMessage(null);
    setCustomTextMessage(null);
    setMarkClean(true);
  };

  /** Uploads the original picture to the customer's storage if it isn't there yet, and says where it is. */
  const storeArtwork = async (supabase: SupabaseClient, userId: string): Promise<string> => {
    if (artwork.storagePath) return artwork.storagePath;
    const path = await uploadPicture(supabase, userId, artwork);
    const url = artwork.url;
    setArtwork((now) => (now.url === url ? { ...now, storagePath: path } : now));
    return path;
  };

  const areaCenter = { xMm: (area.left + area.right) / 2, yMm: (area.bottom + area.top) / 2 };

  const changeTitleText = (text: string) => {
    // Longer titles shrink to fit; only refuse what can't fit even at the smallest size.
    if (fittedTitleSize(font, stack, text) !== null) {
      setTitle((current) => ({ ...current, text }));
      setTitleMessage(null);
    } else {
      const fit = titleFit(text, TITLE_SIZE_RANGE_MM.min, font, stack);
      setTitleMessage(fit.fits ? null : fit.reason);
    }
  };

  const changeTitleSize = (sizeMm: number) => {
    if (titleFit(title.text, sizeMm, font, stack).fits) {
      setTitle((current) => ({ ...current, sizeMm }));
      setTitleMessage(null);
      return;
    }
    const largest = largestFittingSize(
      (size) => measureTitleMm(title.text, font, size, largeTitleBox(stack).widthMm).box,
      largeTitleBox(stack),
      TITLE_SIZE_RANGE_MM.min,
      sizeMm,
    );
    if (largest !== null) setTitle((current) => ({ ...current, sizeMm: largest }));
    setTitleMessage("That's the largest size that fits across the spines and within the shortest book.");
  };

  const changeFont = (key: string) => {
    const nextFont = fontByKey(key);
    // A wider font just makes the text a little smaller; refuse only if it can't fit at all.
    if (fittedTitleSize(nextFont, stack) === null) return setTitleMessage(`${nextFont.label} is too wide for this title, even at the smallest size.`);
    if (fittedSpineSize(spineLabels, nextFont, stack) === null)
      return setSpineMessage(`${nextFont.label} is too wide for the spine text, even at the smallest size.`);
    setFontKey(key);
    setTitleMessage(null);
    setSpineMessage(null);
  };

  const changeSpineMode = (mode: SpineTextMode) => {
    const labels = labelsFor(mode, books);
    if (fittedSpineSize(labels, font, stack) === null) {
      const fit = spineFit(labels, SPINE_SIZE_RANGE_MM.min, font, stack);
      return setSpineMessage(fit.fits ? null : fit.reason);
    }
    setSpineMode(mode);
    setSpineMessage(null);
  };

  const changeSpineCustomText = (id: number, text: string) => {
    const nextBooks = books.map((book) => (book.id === id ? { ...book, customText: text } : book));
    const index = books.findIndex((book) => book.id === id);
    // Long words or a fourth line shrink the spine text; only refuse what can't fit even at the smallest size.
    const nextLabels = labelsFor(spineMode, nextBooks);
    if (fittedSpineSize(nextLabels, font, stack) === null) {
      const fit = spineFit(nextLabels.map((label, i) => (i === index ? label : "")), SPINE_SIZE_RANGE_MM.min, font, stack);
      return setCustomTextMessage({ id, text: fit.fits ? "That's too long to fit." : fit.reason.replace(/^Book \d+: /, "") });
    }
    setBooks(nextBooks);
    setCustomTextMessage(null);
  };

  const changeSpineDirection = (direction: SpineTextDirection) => {
    if (fittedSpineSize(spineLabels, font, stack, direction) === null) {
      const fit = spineFit(spineLabels, SPINE_SIZE_RANGE_MM.min, font, stack, direction);
      return setSpineMessage(`That direction doesn't leave enough room. ${fit.fits ? "" : fit.reason}`);
    }
    setSpineDirection(direction);
    setSpineMessage(null);
  };

  const changeArrangement = (next: Arrangement) => {
    const nextStack = computeStack(previewBooks, settings, next);
    if (fittedTitleSize(font, nextStack) === null) {
      return setTitleMessage(
        next.orientation === "stacked"
          ? "The title is too long to fit across stacked books, even at the smallest size. Shorten it first."
          : "The title won't fit that way, even at the smallest size. Shorten it first.",
      );
    }
    if (next.orientation !== arrangement.orientation) {
      setRawPlacement(null);
      // A pile shows only the spines, so spine wraps are the natural choice. Full cover stays one click away.
      if (next.orientation === "stacked") setProduct("spineWrap");
    }
    setArrangement(next);
    setTitleMessage(null);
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
  const protectedMatches = findProtectedNames([title.text, ...spineLabels], siteSettings.protectedNames);


  // All spine text blocks line up on one line; the longest block decides how far it can slide.
  const spineMeasured = spineLabels.map((label, index) =>
    stack.spines[index] ? measureSpineTextMm(label, font, spineSize, spineDirection, spineSpace(stack.spines[index], stack)) : null,
  );
  const longestSpineBlockMm = Math.max(
    0,
    ...spineMeasured.map((measured, index) => (spineLabels[index] && measured?.lines ? measured.box.heightMm : 0)),
  );
  const spineLineMm = spineTextLine(stack, longestSpineBlockMm, spinePositionPct, spineAnchor, SPINE_TEXT_INSET_MM);

  const sceneProps = {
    stack,
    artwork,
    placement,
    font,
    textColor,
    title: titleBlock,
    spineLines: spineLabels.map((label, index) => spineMeasured[index]?.lines ?? [label]),
    spineAlign,
    spineAnchor,
    spineLineMm,
    spineSizeMm: spineSize,
    spineDirection,
  };

  /** Everything the print file needs. Text arrives already wrapped, since wrapping uses the browser's fonts. */
  function printDesign(artworkPath: string): PrintDesign {
    return {
      title: titleBlock,
      spineLines: sceneProps.spineLines,
      spineSizeMm: spineSize,
      spineDirection,
      spineAlign,
      spineAnchor,
      spineLineMm,
      placement,
      textColor,
      artworkPath,
      image: { widthPx: artwork.widthPx, heightPx: artwork.heightPx },
      books: previewBooks,
      arrangement,
      product,
      fontKey,
      coverColor,
      textBorder,
      borderColor,
    };
  }

  // --- Saving --------------------------------------------------------------------------------------
  /** Everything on screen as a saved design. The picture's storage path is filled in when saving. */
  const savedDesign: SavedDesign = {
    version: START.version,
    unit,
    inchesAccepted,
    books: books.map(({ heightMm, spineMm, coverMm, isbn, customText }) => ({ heightMm, spineMm, coverMm, isbn, customText })),
    product,
    arrangement,
    artwork: artwork.isSample ? null : { path: artwork.storagePath ?? "", name: artwork.name, widthPx: artwork.widthPx, heightPx: artwork.heightPx },
    placement: artwork.isSample ? null : placement,
    lowResAccepted,
    fontKey,
    textColor,
    title,
    spine: { mode: spineMode, sizeMm: spineSizeMm, direction: spineDirection, align: spineAlign, anchor: spineAnchor, positionPct: spinePositionPct },
    textBorder,
    borderColor,
    coverColor,
  };
  // Compared with the last save to spot unsaved changes. The picture is compared by the file open on
  // screen, so uploading it for a proof doesn't count as a change.
  const designKey = JSON.stringify({ ...savedDesign, artwork: artwork.isSample ? null : artwork.url });
  const [savedKey, setSavedKey] = useState(designKey);
  const [markClean, setMarkClean] = useState(false);
  if (markClean) {
    // Just opened a design: what's on screen now is what's saved.
    setMarkClean(false);
    setSavedKey(designKey);
  }
  const dirty = designKey !== savedKey;
  /** Set when heading to the payment page: the design is safely in the order, so don't warn. */
  const leaving = useRef(false);

  // Opening a saved design from "My designs" (/designer?design=<id>).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("design");
    if (!id || !isSupabaseConfigured) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setOpening(true);
      setOpenError(null);
      try {
        const supabase = createClient();
        const { data, error } = await supabase.from("saved_designs").select("id, name, design").eq("id", id).maybeSingle();
        if (error || !data) {
          const { data: user } = await supabase.auth.getUser();
          throw new Error(user.user ? "We couldn't find that design. It may have been deleted." : "Sign in to open your saved design.");
        }
        const saved = readSavedDesign(data.design);
        let picture: Artwork | null = null;
        let pictureProblem: string | null = null;
        if (saved.artwork) {
          try {
            picture = await downloadPicture(supabase, saved.artwork);
          } catch (cause) {
            pictureProblem = cause instanceof Error ? cause.message : "We couldn't open this design's picture.";
          }
        }
        if (cancelled) return;
        applySaved(saved, picture);
        setCurrent({ id: data.id, name: data.name });
        setOpenError(pictureProblem);
      } catch (cause) {
        if (!cancelled) setOpenError(cause instanceof Error ? cause.message : "We couldn't open that design.");
      } finally {
        if (!cancelled) setOpening(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Runs once, when the designer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn before leaving with unsaved changes: closing the tab, reloading, or following a link.
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const linkClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!window.confirm("You have unsaved changes to this design. Leave without saving?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", linkClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", linkClick, true);
    };
  }, [dirty]);

  async function saveDesign(name: string, asNew: boolean): Promise<SaveResult> {
    const supabase = createClient();
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return { ok: false, signIn: true, message: "Sign in to save your design." };
    const keyAtSave = designKey;
    try {
      const path = artwork.isSample ? null : await storeArtwork(supabase, user.user.id);
      const design: SavedDesign = { ...savedDesign, artwork: savedDesign.artwork && path ? { ...savedDesign.artwork, path } : null };
      const row = { name, design, book_count: books.length, product };
      const result =
        current && !asNew
          ? await supabase.from("saved_designs").update(row).eq("id", current.id).select("id").single()
          : await supabase.from("saved_designs").insert(row).select("id").single();
      if (result.error || !result.data) throw new Error("We couldn't save your design. Please try again.");
      setCurrent({ id: result.data.id, name });
      setSavedKey(keyAtSave);
      window.history.replaceState(null, "", `/designer?design=${result.data.id}`);
      return { ok: true };
    } catch (cause) {
      return { ok: false, message: cause instanceof Error ? cause.message : "We couldn't save your design. Please try again." };
    }
  }

  const orderSummary = (
    <div className="border border-line bg-coal/60 p-4">
      <h2 className="font-display text-lg">Ready to order?</h2>
      <ul className="mt-3 flex flex-col gap-1 text-sm">
        {checklist.map((item) => (
          <li key={item.label} className={item.ok ? "text-bone" : "text-ash"}>
            <span className={item.ok ? "text-fold" : "text-brass"}>{item.ok ? "✓" : "○"}</span> {item.label}
          </li>
        ))}
      </ul>
      {protectedMatches.length > 0 ? (
        <p className="mt-3 border-l-2 border-brass bg-brass/10 px-3 py-2 text-xs">
          Your text mentions <strong>{protectedMatches.map((name) => `“${name}”`).join(", ")}</strong>. We can&rsquo;t print copyrighted or
          trademarked titles, so we&rsquo;d have to refund a printed order that uses it. Your own pictures are fine on any series: just leave
          the protected title off.
        </p>
      ) : null}
      <CheckoutPanel
        site={siteSettings}
        books={previewBooks}
        arrangement={arrangement}
        ready={ready}
        designerAgreements={[...(isLowRes ? (["lowres"] as const) : []), ...(unit === "in" ? (["inches"] as const) : [])]}
        design={printDesign}
        saved={savedDesign}
        savedDesignId={current?.id ?? null}
        storeArtwork={storeArtwork}
        onLeaving={() => {
          leaving.current = true;
        }}
      />
      <ProofDownload
        artwork={artwork}
        blocked={
          artwork.isSample
            ? "Upload your own artwork to download a proof."
            : issues.length > 0
              ? "Finish the book measurements to download a proof."
              : fitWarnings.length > 0
                ? "Make all the text fit to download a proof."
                : null
        }
        design={printDesign}
        storeArtwork={storeArtwork}
      />
    </div>
  );

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
      <SaveBar current={current} dirty={dirty} loading={opening} loadError={openError} onSave={saveDesign} />
      {/* Its own box, so the sticky preview can't slide over the print preview below. */}
      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="flex flex-col gap-3 lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1 lg:self-start">
          <TextBar
            fontKey={fontKey}
            textColor={textColor}
            title={{ ...title, sizeMm: titleSize }}
            spineMode={spineMode}
            spineSizeMm={spineSize}
            shrinkNotes={shrinkNotes}
            spineDirection={spineDirection}
            orientation={arrangement.orientation}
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
            onSpineDirectionChange={changeSpineDirection}
            spineAlign={spineAlign}
            spineAnchor={spineAnchor}
            onSpineAnchorChange={setSpineAnchor}
            spinePositionPct={spinePositionPct}
            onSpinePositionChange={setSpinePositionPct}
            onSpineAlignChange={setSpineAlign}
            onTitleAlignChange={(align) => setTitle((current) => ({ ...current, align }))}
            onTitleRowAlignChange={(rowAlign) => setTitle((current) => ({ ...current, rowAlign }))}
          />

          <div className="flex flex-wrap items-stretch gap-2">
            <div className="min-w-56 flex-1">
              <Segmented
                label="How the books are shown"
                value={arrangement.orientation}
                onChange={(orientation) => changeArrangement({ ...arrangement, orientation })}
                options={[
                  { value: "standing", label: "Standing on a shelf" },
                  { value: "stacked", label: "Stacked in a pile" },
                ]}
              />
            </div>
            {arrangement.orientation === "stacked" ? (
              <div className="min-w-56 flex-1">
                <Segmented
                  label="Line the pile up"
                  value={arrangement.align}
                  onChange={(align) => changeArrangement({ ...arrangement, align })}
                  options={[
                    { value: "left", label: "Left" },
                    { value: "center", label: "Centre" },
                    { value: "right", label: "Right" },
                  ]}
                />
              </div>
            ) : null}
          </div>

          <div className="h-[34vh] border border-line bg-night sm:h-[42vh] lg:h-[50vh]">
            <Preview
              {...sceneProps}
              area={area}
              product={product}
              settings={settings}
              loading={uploading}
              onPan={(dx, dy) => setRawPlacement(panPlacement(placement, dx, dy, artwork, area, settings))}
              onZoom={(factor, anchor) => setRawPlacement(zoomPlacement(placement, factor, anchor, artwork, area, settings))}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs text-ash">
            <span>
              {books.length} {books.length === 1 ? "book" : "books"} · {formatLength(stack.rowWidthMm, unit)}{" "}
              {arrangement.orientation === "stacked" ? "tall as a pile" : "wide on the shelf"} · tallest {formatLength(stack.tallestMm, unit)}
            </span>
            <span>Green lines show the folds. Greyed areas won&rsquo;t be printed.</span>
          </div>

          <div className="hidden lg:block">{orderSummary}</div>
        </div>

        <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
          <ArtworkPanel
            artwork={artwork}
            dpi={dpi}
            minDpi={settings.minDpi}
            lowResAccepted={lowResAccepted}
            suggestSpineWrap={suggestSpineWrap}
            loading={uploading}
            onLoadingChange={setUploading}
            onProductChange={setProduct}
            onArtworkChange={changeArtwork}
            onLowResAcceptedChange={setLowResAccepted}
            onDismissSpineWrapSuggestion={() => setSpineWrapDismissed(true)}
            onRecenter={() => setRawPlacement(recenterPlacement(placement, artwork, area, settings))}
            onZoom={(factor) => setRawPlacement(zoomPlacement(placement, factor, areaCenter, artwork, area, settings))}
          />
          <BooksPanel
            books={books}
            issues={issues}
            unit={unit}
            inchesAccepted={inchesAccepted}
            orientation={arrangement.orientation}
            customText={spineMode === "custom"}
            customTextMessage={customTextMessage}
            onUnitChange={setUnit}
            onInchesAcceptedChange={setInchesAccepted}
            onBookChange={updateBook}
            onCustomTextChange={changeSpineCustomText}
            onAddBook={addBook}
            onRemoveBook={removeBook}
            onMoveBook={moveBook}
          />
        </div>
      </div>

      <SheetPreviews
        {...sceneProps}
        product={product}
        settings={settings}
        papers={siteSettings.papers}
        textBorder={textBorder}
        borderColor={borderColor}
        coverColor={coverColor}
        onBorderColorChange={setBorderColor}
        onCoverColorChange={setCoverColor}
        onProductChange={setProduct}
        onTextBorderChange={setTextBorder}
      />

      <div className="lg:hidden">{orderSummary}</div>
    </main>
  );
}
