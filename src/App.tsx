import { useEffect, useMemo, useRef, useState } from 'react';
import { Peggy } from './art/Peggy';
import { SafetySheet } from './components/SafetySheet';
import { SharedTagView } from './components/SharedTagView';
import { Shell } from './components/Shell';
import { StillScreen, type StillMode } from './components/StillScreen';
import * as demo from './demo';
import { checkDraft, liveAvailable, stitch } from './llm';
import { BasketScreen } from './screens/BasketScreen';
import { ClotheslineScreen } from './screens/ClotheslineScreen';
import { FriendChatScreen } from './screens/FriendChatScreen';
import { MoveScreen } from './screens/MoveScreen';
import { StitchScreen } from './screens/StitchScreen';
import { SwapScreen } from './screens/SwapScreen';
import { decodeLabel } from './share';
import { getAllFriends, removeSavedFriend, saveFriendLabel, toggleDidIt } from './store';
import type { CareLabel, Friend, Screen } from './types';

type ViewScreen = Screen | 'friend-chat';
type PendingAction =
  | { type: 'stitch'; ramble: string; owner: string }
  | { type: 'check'; label: CareLabel };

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

export default function App() {
  const [{ demoParam, cleanParam, failParam, embedParam }] = useState(readParams);
  const [scripted, setScripted] = useState<boolean>(true);
  const [screen, setScreen] = useState<ViewScreen>('basket');
  const [clotheslineBack, setClotheslineBack] = useState<ViewScreen>('swap');
  const [basketRamble, setBasketRamble] = useState('');
  const [basketHint, setBasketHint] = useState('');
  const [label, setLabel] = useState<CareLabel>(() => ({
    ...demo.DEMO_LABEL,
    mine: [...demo.DEMO_LABEL.mine],
    loopIn: { kind: 'none' },
    shareLoopIn: false,
  }));
  const [stitchRunId, setStitchRunId] = useState(0);
  const [gating, setGating] = useState(false);
  const [draftChecking, setDraftChecking] = useState(false);
  const [stillMode, setStillMode] = useState<StillMode | null>(null);
  const [stillReturnScreen, setStillReturnScreen] = useState<ViewScreen>('basket');
  const pendingActionRef = useRef<PendingAction | null>(null);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [friends, setFriends] = useState<Friend[]>(() => getAllFriends());
  const [activeFriendId, setActiveFriendId] = useState<string>(() => getAllFriends()[0]?.id ?? '');
  const [sharedLabel, setSharedLabel] = useState<CareLabel | null>(() =>
    decodeLabel(window.location.hash),
  );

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
      const parsed = decodeLabel(window.location.hash);
      if (parsed) {
        setStillMode(null);
        setSafetyOpen(false);
        setGating(false);
        setSharedLabel(parsed);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const activeFriend = useMemo(() => {
    return friends.find((f) => f.id === activeFriendId) ?? friends[0] ?? null;
  }, [friends, activeFriendId]);

  function clearUrlFragment() {
    if (window.location.hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }

  async function handleStitch(rambleText: string, ownerName: string) {
    setBasketRamble(rambleText);
    setBasketHint('');
    setStillReturnScreen('basket');
    pendingActionRef.current = { type: 'stitch', ramble: rambleText, owner: ownerName };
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
        loopIn: { kind: 'none' },
        shareLoopIn: false,
      };
      setLabel(nextLabel);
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
    setStitchRunId((n) => n + 1);
    setScreen('stitch');
  }

  async function handleApproveDraft(edited: CareLabel) {
    setDraftChecking(true);
    setStillReturnScreen('stitch');
    pendingActionRef.current = { type: 'check', label: edited };
    try {
      const result =
        scripted && failParam
          ? ({ ok: false, reason: 'check-failed' } as const)
          : await checkDraft(edited, { demo: scripted });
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

      setLabel({
        ...edited,
        owner: edited.owner.trim() || 'Me',
      });
      setScreen('swap');
    } catch {
      setDraftChecking(false);
      setStillMode('soft');
    }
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

  function handleSaveToClothesline(tagToSave: CareLabel, fromScreen: ViewScreen) {
    const saved = saveFriendLabel(tagToSave);
    const updated = getAllFriends();
    setFriends(updated);
    setActiveFriendId(saved.id);
    setClotheslineBack(fromScreen);
    setScreen('clothesline');
  }

  function handleSaveSharedTag() {
    if (!sharedLabel) return;
    const saved = saveFriendLabel(sharedLabel, 'Shared link');
    const updated = getAllFriends();
    setFriends(updated);
    setActiveFriendId(saved.id);
    setSharedLabel(null);
    clearUrlFragment();
    setClotheslineBack('basket');
    setScreen('clothesline');
  }

  function handleDismissSharedTag() {
    setSharedLabel(null);
    clearUrlFragment();
    setScreen('basket');
  }

  function handleSelectFriend(friend: Friend) {
    setActiveFriendId(friend.id);
    setScreen('move');
  }

  function handleToggleDidIt(friendId: string) {
    toggleDidIt(friendId);
    setFriends(getAllFriends());
  }

  function handleRemoveFriend(friendId: string) {
    removeSavedFriend(friendId);
    const updated = getAllFriends();
    setFriends(updated);
    setActiveFriendId(updated[0]?.id ?? '');
    setScreen('clothesline');
  }

  const showDemoBadge = scripted && !cleanParam;
  const isStillActive = stillMode !== null || safetyOpen;
  const progressScreen: Screen = screen === 'friend-chat' ? 'swap' : screen;

  return (
    <Shell
      screen={progressScreen}
      onOpenSafety={() => setSafetyOpen(true)}
      showDemoBadge={showDemoBadge}
      isStill={isStillActive}
      hidePager={Boolean(sharedLabel) || gating || isStillActive}
    >
      {gating ? (
        <section className="screen screen-checking" aria-live="polite" data-testid="screen-checking">
          <Peggy pose="idle" size={108} />
          <p className="voice">Checking…</p>
        </section>
      ) : sharedLabel ? (
        <SharedTagView
          label={sharedLabel}
          onSave={handleSaveSharedTag}
          onDismiss={handleDismissSharedTag}
        />
      ) : (
        <div key={screen} className="screen-stage">
          {screen === 'basket' && (
            <BasketScreen
              scripted={scripted}
              initialRamble={basketRamble}
              initialHint={basketHint}
              onStitch={handleStitch}
              onJustVibes={handleJustVibes}
            />
          )}
          {screen === 'stitch' && (
            <StitchScreen
              label={label}
              stitchRunId={stitchRunId}
              checking={draftChecking}
              onChange={setLabel}
              onApprove={handleApproveDraft}
              onBack={() => setScreen('basket')}
            />
          )}
          {screen === 'swap' && (
            <SwapScreen
              label={label}
              scripted={scripted}
              embed={embedParam}
              onBack={() => setScreen('stitch')}
              onViewAsFriend={() => setScreen('friend-chat')}
              onSeeClothesline={() => {
                setClotheslineBack('swap');
                setScreen('clothesline');
              }}
            />
          )}
          {screen === 'friend-chat' && (
            <FriendChatScreen
              label={label}
              onBack={() => setScreen('swap')}
              onSaveTag={(tag) => handleSaveToClothesline(tag, 'friend-chat')}
            />
          )}
          {screen === 'clothesline' && (
            <ClotheslineScreen
              friends={friends}
              onSelectFriend={handleSelectFriend}
              onBack={() => setScreen(clotheslineBack)}
            />
          )}
          {screen === 'move' && activeFriend && (
            <MoveScreen
              friend={activeFriend}
              onToggleDidIt={handleToggleDidIt}
              onRemoveFriend={handleRemoveFriend}
              onOpenSafety={() => setSafetyOpen(true)}
              onBack={() => setScreen('clothesline')}
            />
          )}
        </div>
      )}

      <StillScreen
        open={stillMode !== null}
        mode={stillMode ?? 'risk'}
        onBack={() => {
          setStillMode(null);
          setScreen(stillReturnScreen);
        }}
        onTryAgain={handleSoftTryAgain}
        onJustVibes={handleJustVibes}
      />

      <SafetySheet open={safetyOpen} onClose={() => setSafetyOpen(false)} />
    </Shell>
  );
}
