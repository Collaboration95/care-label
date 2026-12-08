import { useEffect, useMemo, useRef, useState } from 'react';
import { SafetySheet } from './components/SafetySheet';
import { SharedTagView } from './components/SharedTagView';
import { Shell } from './components/Shell';
import { StillScreen, type StillMode } from './components/StillScreen';
import * as demo from './demo';
import { checkDraft, liveAvailable, stitch } from './llm';
import { deriveAsk, isAnon } from './names';
import { screen as screenText, screenLabel } from './safety';
import { BasketScreen } from './screens/BasketScreen';
import { ClotheslineScreen } from './screens/ClotheslineScreen';
import { FriendChatScreen } from './screens/FriendChatScreen';
import { MoveScreen } from './screens/MoveScreen';
import { StitchScreen } from './screens/StitchScreen';
import { SwapScreen } from './screens/SwapScreen';
import './screens/friend.css';
import { decodeLabel } from './share';
import {
  friendIdForOwner,
  getAllFriends,
  removeSavedFriend,
  saveFriendLabel,
} from './store';
import type { CareLabel, Friend, Screen } from './types';

type ViewScreen = Screen | 'friend-chat' | 'shared';
type PendingAction =
  | { type: 'stitch'; ramble: string; owner: string }
  | { type: 'check'; label: CareLabel };

interface StitchedOriginals {
  move: string;
  jio: string;
  dont: string;
  ask?: string;
}

const HEAVY_KEY = 'HEAVY_RAMBLE';
const demoExports = demo as Record<string, unknown>;

export const HEAVY_RAMBLE_FALLBACK: string =
  typeof demoExports[HEAVY_KEY] === 'string'
    ? (demoExports[HEAVY_KEY] as string)
    : "I'm so done, I can't do this anymore";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function readParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    demoParam: params.get('demo') === '1',
    cleanParam: params.get('clean') === '1',
    failParam: params.get('fail') === '1',
    embedParam: params.get('embed') === '1',
  };
}

function decodeAndScreenHash(hash: string): { label: CareLabel | null; blocked: boolean } {
  const parsed = decodeLabel(hash);
  if (!parsed) return { label: null, blocked: false };
  const result = screenLabel(parsed);
  if (result.level !== 'none') {
    return { label: null, blocked: true };
  }
  return { label: parsed, blocked: false };
}

function isUneditedVibesLabel(edited: CareLabel): boolean {
  const preset = demo.VIBES_LABEL;
  return (
    edited.source === 'vibes' &&
    edited.owner === preset.owner &&
    edited.move === preset.move &&
    edited.jio === preset.jio &&
    edited.dont === preset.dont &&
    (edited.ask ?? '') === (preset.ask ?? '') &&
    edited.mine.length === preset.mine.length &&
    edited.mine.every((sym, idx) => sym === preset.mine[idx]) &&
    edited.loopIn.kind === 'none' &&
    !edited.shareLoopIn
  );
}

function applyFreshAsk(edited: CareLabel, originals: StitchedOriginals): CareLabel {
  const fieldsEdited =
    edited.move.trim() !== originals.move.trim() ||
    edited.jio.trim() !== originals.jio.trim() ||
    edited.dont.trim() !== originals.dont.trim();
  const origAsk = (originals.ask ?? '').trim();
  const editedAsk = (edited.ask ?? '').trim();
  const askEdited = editedAsk !== '' && editedAsk !== origAsk;
  const nextAsk = askEdited
    ? editedAsk
    : editedAsk === '' || fieldsEdited || !origAsk
      ? deriveAsk(edited)
      : origAsk;

  return {
    ...edited,
    owner: edited.owner.trim() || 'Me',
    ask: nextAsk,
  };
}

export default function App() {
  const [{ demoParam, cleanParam, failParam, embedParam }] = useState(readParams);
  const [initialHash] = useState(() => decodeAndScreenHash(window.location.hash));
  const [scripted, setScripted] = useState<boolean>(true);
  const [screen, setScreen] = useState<ViewScreen>(() =>
    initialHash.label ? 'shared' : 'basket',
  );
  const [clotheslineBack, setClotheslineBack] = useState<ViewScreen>('swap');
  const [moveBack, setMoveBack] = useState<ViewScreen>('clothesline');
  const [basketRamble, setBasketRamble] = useState('');
  const [basketHint, setBasketHint] = useState('');
  const [label, setLabel] = useState<CareLabel>(() => ({
    ...demo.DEMO_LABEL,
    mine: [...demo.DEMO_LABEL.mine],
    loopIn: { kind: 'none' },
    shareLoopIn: false,
  }));
  const [stitchedOriginals, setStitchedOriginals] = useState<StitchedOriginals>(() => ({
    move: demo.DEMO_LABEL.move,
    jio: demo.DEMO_LABEL.jio,
    dont: demo.DEMO_LABEL.dont,
    ask: demo.DEMO_LABEL.ask,
  }));
  const [stitchRunId, setStitchRunId] = useState(0);
  const [swapNameVisible, setSwapNameVisible] = useState(false);
  const [stitchAnnouncement, setStitchAnnouncement] = useState('');
  const [gating, setGating] = useState(false);
  const [draftChecking, setDraftChecking] = useState(false);
  const [stillMode, setStillMode] = useState<StillMode | null>(() =>
    initialHash.blocked ? 'risk' : null,
  );
  const [stillReturnScreen, setStillReturnScreen] = useState<ViewScreen>('basket');
  const pendingActionRef = useRef<PendingAction | null>(null);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [safetyOrigin, setSafetyOrigin] = useState<'shell' | 'heavy'>('shell');
  const [friends, setFriends] = useState<Friend[]>(() => getAllFriends());
  const [transientFriend, setTransientFriend] = useState<Friend | null>(null);
  const [justSavedId, setJustSavedId] = useState<string | null>(null);
  const [activeFriendId, setActiveFriendId] = useState<string>(() => getAllFriends()[0]?.id ?? '');
  const [sharedLabel, setSharedLabel] = useState<CareLabel | null>(() => initialHash.label);

  const stageRef = useRef<HTMLDivElement>(null);
  const prevScreenRef = useRef<ViewScreen>(screen);
  const prevStitchRunRef = useRef<number>(0);

  useEffect(() => {
    if (demoParam) {
      setScripted(true);
      return;
    }
    let active = true;
    liveAvailable()
      .then((live) => {
        if (active) setScripted(!live);
      })
      .catch(() => {
        if (active) setScripted(true);
      });
    return () => {
      active = false;
    };
  }, [demoParam]);

  useEffect(() => {
    const onHash = () => {
      const { label: parsed, blocked } = decodeAndScreenHash(window.location.hash);
      if (blocked) {
        setSharedLabel(null);
        setTransientFriend(null);
        setSafetyOpen(false);
        setGating(false);
        setStillReturnScreen('basket');
        setStillMode('risk');
        setScreen('basket');
        return;
      }
      if (parsed) {
        setStillMode(null);
        setSafetyOpen(false);
        setGating(false);
        setTransientFriend(null);
        setSharedLabel(parsed);
        setScreen('shared');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Announce "Stitching your tag" once per stitch run via the aria-live polite region.
  useEffect(() => {
    if (gating || screen !== 'stitch' || stitchRunId === 0) {
      setStitchAnnouncement('');
      return;
    }
    setStitchAnnouncement('Stitching your tag');
    const timer = window.setTimeout(() => {
      setStitchAnnouncement('');
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [stitchRunId, screen, gating]);

  // Focus the new screen's h1 (tabIndex -1) after each screen transition, unless a sheet is active.
  useEffect(() => {
    if (gating || stillMode !== null || safetyOpen) {
      return;
    }

    const screenChanged = prevScreenRef.current !== screen;
    const restitched = screen === 'stitch' && prevStitchRunRef.current !== stitchRunId;
    prevScreenRef.current = screen;
    prevStitchRunRef.current = stitchRunId;

    if (!screenChanged && !restitched) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      if (document.querySelector('[role="dialog"]')) return;
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
      const h1 =
        stageRef.current?.querySelector<HTMLHeadingElement>('h1') ??
        document.querySelector<HTMLHeadingElement>('.screen-stage h1');
      if (!h1) return;
      if (!h1.hasAttribute('tabindex')) {
        h1.tabIndex = -1;
      }
      h1.focus({ preventScroll: true });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [screen, stitchRunId, gating, stillMode, safetyOpen]);

  const activeFriend = useMemo(() => {
    if (transientFriend && transientFriend.id === activeFriendId) {
      return transientFriend;
    }
    return friends.find((f) => f.id === activeFriendId) ?? friends[0] ?? null;
  }, [friends, activeFriendId, transientFriend]);

  function clearUrlFragment() {
    if (window.location.hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }

  function openSafety(origin: 'shell' | 'heavy') {
    setSafetyOrigin(origin);
    setSafetyOpen(true);
  }

  async function handleStitch(rambleText: string, ownerName: string) {
    setBasketRamble(rambleText);
    setBasketHint('');
    setStillReturnScreen('basket');
    pendingActionRef.current = { type: 'stitch', ramble: rambleText, owner: ownerName };

    // Deterministic on-device pre-screen: go straight to StillScreen with zero Stitch frames.
    const pre = screenText(rambleText.trim());
    const ownerPre = ownerName ? screenText(ownerName) : null;
    if (
      pre.level === 'clear' ||
      pre.level === 'ambiguous' ||
      ownerPre?.level === 'clear' ||
      ownerPre?.level === 'ambiguous'
    ) {
      setStillMode('risk');
      return;
    }

    setGating(true);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    try {
      const [outcome] = await Promise.all([
        stitch(rambleText, { demo: scripted, owner: ownerName }),
        delay(reduced ? 100 : 650),
      ]);
      setGating(false);

      if (!outcome.ok) {
        if (outcome.reason === 'risk' || outcome.reason === 'ambiguous') {
          setStillMode('risk');
        } else if (outcome.reason === 'unclear') {
          setBasketHint('Write a bit more so Peggy can stitch it.');
        } else {
          // 'timeout' | 'check-failed' -> fail closed with soft screen
          setStillMode('soft');
        }
        return;
      }

      const nextLabel: CareLabel = {
        ...outcome.label,
        owner: ownerName || outcome.label.owner || 'Me',
        mine: outcome.label.mine.length > 0 ? [...outcome.label.mine].slice(0, 2) : ['listen'],
        ask: outcome.label.ask?.trim() || deriveAsk(outcome.label),
        loopIn: { kind: 'none' },
        shareLoopIn: false,
      };
      setLabel(nextLabel);
      setSwapNameVisible(false);
      setStitchedOriginals({
        move: nextLabel.move,
        jio: nextLabel.jio,
        dont: nextLabel.dont,
        ask: nextLabel.ask,
      });
      setStitchRunId((n) => n + 1);
      setScreen('stitch');
    } catch {
      setGating(false);
      setStillMode('soft');
    }
  }

  function handleJustVibes() {
    setStillMode(null);
    setBasketHint('');
    const nextLabel: CareLabel = {
      ...demo.VIBES_LABEL,
      mine: [...demo.VIBES_LABEL.mine].slice(0, 2),
      loopIn: { kind: 'none' },
      shareLoopIn: false,
      source: 'vibes',
    };
    setLabel(nextLabel);
    setSwapNameVisible(false);
    setStitchedOriginals({
      move: nextLabel.move,
      jio: nextLabel.jio,
      dont: nextLabel.dont,
      ask: nextLabel.ask,
    });
    setStitchRunId((n) => n + 1);
    setScreen('stitch');
  }

  async function handleApproveDraft(edited: CareLabel) {
    // The unchanged Just vibes preset is fixed, pre-vetted text so it skips checkDraft.
    if (isUneditedVibesLabel(edited)) {
      const nextOwner = edited.owner.trim() || 'Me';
      if (isAnon(nextOwner)) {
        setSwapNameVisible(true);
      }
      setLabel({
        ...edited,
        owner: nextOwner,
      });
      setScreen('swap');
      return;
    }

    const prepared = applyFreshAsk(edited, stitchedOriginals);

    setDraftChecking(true);
    setStillReturnScreen('stitch');
    pendingActionRef.current = { type: 'check', label: prepared };
    try {
      const result =
        scripted && failParam
          ? ({ ok: false, reason: 'check-failed' } as const)
          : await checkDraft(prepared, { demo: scripted });
      setDraftChecking(false);

      if (!result.ok) {
        if (result.reason === 'risk' || result.reason === 'ambiguous') {
          setStillMode('risk');
        } else {
          // 'timeout' | 'check-failed' -> fail closed with soft screen
          setStillMode('soft');
        }
        return;
      }

      if (isAnon(prepared.owner)) {
        setSwapNameVisible(true);
      }
      setLabel(prepared);
      setScreen('swap');
    } catch {
      setDraftChecking(false);
      setStillMode('soft');
    }
  }

  function handleOwnerChange(nextOwner: string) {
    const cleaned = nextOwner
      .replace(/[^\p{L}\p{M} .'-]/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 20);
    setSwapNameVisible(true);
    const namePre = cleaned ? screenText(cleaned) : null;
    if (namePre && (namePre.level === 'clear' || namePre.level === 'ambiguous')) {
      setLabel((prev) => ({ ...prev, owner: 'Me' }));
      setStillReturnScreen('swap');
      setStillMode('risk');
      return;
    }
    setLabel((prev) => ({
      ...prev,
      owner: cleaned || 'Me',
    }));
  }

  function handleSoftTryAgain() {
    setStillMode(null);
    const pending = pendingActionRef.current;
    if (!pending) {
      setScreen(stillReturnScreen);
      return;
    }
    if (pending.type === 'stitch') {
      void handleStitch(pending.ramble, pending.owner);
    } else {
      void handleApproveDraft(pending.label);
    }
  }

  function handleStillBack() {
    const returnTo = stillReturnScreen;
    if (stillMode === 'risk' && window.location.hash.includes('l=')) {
      clearUrlFragment();
    }
    setStillMode(null);
    setScreen(returnTo);
    if (returnTo === 'basket') {
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('[data-testid="ramble-input"]')?.focus({
          preventScroll: true,
        });
      });
    }
  }

  function handleReplyFromChat(tagToReply: CareLabel) {
    const id = friendIdForOwner(tagToReply.owner);
    const replyFriend: Friend = {
      id,
      label: {
        ...tagToReply,
        mine: [...tagToReply.mine],
        ask: tagToReply.ask?.trim() || deriveAsk(tagToReply),
      },
      group: tagToReply.source === 'vibes' ? 'Just vibes' : 'Saved tag',
      savedAt: Date.now(),
    };
    setTransientFriend(replyFriend);
    setActiveFriendId(id);
    setMoveBack('friend-chat');
    setScreen('move');
  }

  function handleSaveToClothesline(tagToSave: CareLabel, fromScreen: ViewScreen) {
    const saved = saveFriendLabel(tagToSave);
    const updated = getAllFriends();
    setFriends(updated);
    setTransientFriend(null);
    setJustSavedId(saved.id);
    setActiveFriendId(saved.id);
    setClotheslineBack(fromScreen);
    setScreen('clothesline');
  }

  function handleAskSharedTag() {
    if (!sharedLabel) return;
    const id = friendIdForOwner(sharedLabel.owner);
    const replyFriend: Friend = {
      id,
      label: {
        ...sharedLabel,
        mine: [...sharedLabel.mine],
        ask: sharedLabel.ask?.trim() || deriveAsk(sharedLabel),
      },
      group: 'Shared link',
      savedAt: Date.now(),
    };
    setTransientFriend(replyFriend);
    setActiveFriendId(id);
    setMoveBack('shared');
    setScreen('move');
  }

  function handleSaveSharedTag() {
    if (!sharedLabel) return;
    const saved = saveFriendLabel(sharedLabel, 'Shared link');
    const updated = getAllFriends();
    setFriends(updated);
    setTransientFriend(null);
    setJustSavedId(saved.id);
    setActiveFriendId(saved.id);
    setSharedLabel(null);
    clearUrlFragment();
    setClotheslineBack('basket');
    setScreen('clothesline');
  }

  function handleDismissSharedTag() {
    setSharedLabel(null);
    setTransientFriend(null);
    clearUrlFragment();
    setScreen('basket');
  }

  function handleSelectFriend(friend: Friend) {
    setTransientFriend(null);
    setActiveFriendId(friend.id);
    setMoveBack('clothesline');
    setScreen('move');
  }

  function handleRemoveFriend(friendId: string) {
    removeSavedFriend(friendId);
    const updated = getAllFriends();
    setFriends(updated);
    setTransientFriend((prev) => (prev?.id === friendId ? null : prev));
    setJustSavedId((prev) => (prev === friendId ? null : prev));
    setActiveFriendId(updated[0]?.id ?? '');
    setScreen(
      moveBack === 'friend-chat'
        ? 'friend-chat'
        : moveBack === 'shared'
          ? 'shared'
          : 'clothesline',
    );
  }

  const showDemoBadge = scripted && !cleanParam;
  const isStillActive = stillMode !== null || safetyOpen;
  const progressScreen: Screen = gating
    ? 'stitch'
    : screen === 'friend-chat'
      ? 'swap'
      : screen === 'shared'
        ? 'basket'
        : screen;

  return (
    <Shell
      screen={progressScreen}
      onOpenSafety={() => openSafety('shell')}
      showDemoBadge={showDemoBadge}
      isStill={isStillActive}
      hidePager={
        screen === 'shared' ||
        (screen === 'move' && moveBack === 'shared') ||
        isStillActive
      }
    >
      <div
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
        data-testid="stitch-announcement"
      >
        {stitchAnnouncement}
      </div>

      <div key={gating ? 'stitch' : screen} ref={stageRef} className="screen-stage">
        {!gating && screen === 'shared' && sharedLabel && (
          <SharedTagView
            label={sharedLabel}
            onAsk={handleAskSharedTag}
            onSave={handleSaveSharedTag}
            onDismiss={handleDismissSharedTag}
          />
        )}
        {!gating && screen === 'basket' && (
          <BasketScreen
            scripted={scripted}
            initialRamble={basketRamble}
            initialHint={basketHint}
            onStitch={handleStitch}
            onJustVibes={handleJustVibes}
            onOpenClothesline={() => {
              setClotheslineBack('basket');
              setScreen('clothesline');
            }}
          />
        )}
        {(gating || screen === 'stitch') && (
          <StitchScreen
            label={label}
            stitchRunId={stitchRunId}
            gating={gating}
            checking={draftChecking}
            onChange={setLabel}
            onApprove={handleApproveDraft}
            onBack={() => setScreen('basket')}
            onEditDone={(edited) => {
              const r = screenLabel(edited);
              if (r.level === 'clear' || r.level === 'ambiguous') {
                // "You could ask" isn't shown on the Stitch tag, so a risky ask would sit there unseen.
                const askRisk = screenText(edited.ask ?? '').level;
                if (askRisk === 'clear' || askRisk === 'ambiguous') setLabel({ ...edited, ask: '' });
                setStillReturnScreen('stitch');
                setStillMode('risk');
              }
            }}
            ramble={gating || label?.source === 'ramble' ? basketRamble : undefined}
          />
        )}
        {!gating && screen === 'swap' && (
          <SwapScreen
            label={label}
            scripted={scripted}
            embed={embedParam}
            canEditOwner={swapNameVisible}
            onOwnerChange={handleOwnerChange}
            onBack={() => setScreen('stitch')}
            onViewAsFriend={() => setScreen('friend-chat')}
            onSeeClothesline={() => {
              setClotheslineBack('swap');
              setScreen('clothesline');
            }}
          />
        )}
        {!gating && screen === 'friend-chat' && (
          <FriendChatScreen
            label={label}
            onBack={() => setScreen('swap')}
            onReply={handleReplyFromChat}
            onSaveTag={(tag) => handleSaveToClothesline(tag, 'friend-chat')}
          />
        )}
        {!gating && screen === 'clothesline' && (
          <ClotheslineScreen
            friends={friends}
            scripted={scripted}
            justSavedId={justSavedId}
            onSelectFriend={handleSelectFriend}
            onBack={() => setScreen(clotheslineBack)}
          />
        )}
        {!gating && screen === 'move' && activeFriend && (
          <MoveScreen
            friend={activeFriend}
            canRemove={moveBack !== 'shared'}
            onRemoveFriend={handleRemoveFriend}
            onOpenSafety={() => openSafety('heavy')}
            onBack={() => setScreen(moveBack)}
          />
        )}
      </div>

      <StillScreen
        open={stillMode !== null}
        mode={stillMode ?? 'risk'}
        onBack={handleStillBack}
        onTryAgain={handleSoftTryAgain}
        onJustVibes={handleJustVibes}
        getReturnFocus={() =>
          stillReturnScreen === 'basket'
            ? document.querySelector<HTMLElement>('[data-testid="ramble-input"]')
            : null
        }
      />

      <SafetySheet
        open={safetyOpen}
        onClose={() => setSafetyOpen(false)}
        getReturnFocus={() =>
          safetyOrigin === 'heavy'
            ? document.querySelector<HTMLElement>('[data-testid="heavy-to-safety"]')
            : document.querySelector<HTMLElement>('[data-testid="open-safety"]')
        }
      />
    </Shell>
  );
}
