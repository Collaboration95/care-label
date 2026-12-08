import { useEffect, useMemo, useState } from 'react';
import { Peggy } from './art/Peggy';
import { SafetySheet } from './components/SafetySheet';
import { SharedTagView } from './components/SharedTagView';
import { Shell } from './components/Shell';
import { StillScreen } from './components/StillScreen';
import * as demo from './demo';
import { checkDraft, liveAvailable, stitch } from './llm';
import { BasketScreen } from './screens/BasketScreen';
import { ClotheslineScreen } from './screens/ClotheslineScreen';
import { MoveScreen } from './screens/MoveScreen';
import { StitchScreen } from './screens/StitchScreen';
import { SwapScreen } from './screens/SwapScreen';
import { decodeLabel } from './share';
import { getAllFriends, saveFriendLabel, toggleDidIt } from './store';
import type { CareLabel, Friend, Screen } from './types';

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
  };
}

export default function App() {
  const [{ demoParam, cleanParam }] = useState(readParams);
  const [scripted, setScripted] = useState<boolean>(true);
  const [screen, setScreen] = useState<Screen>('basket');
  const [basketRamble, setBasketRamble] = useState('');
  const [basketName, setBasketName] = useState('');
  const [label, setLabel] = useState<CareLabel>(() => ({
    ...demo.DEMO_LABEL,
    mine: [...demo.DEMO_LABEL.mine],
    loopIn: { kind: 'none' },
  }));
  const [stitchRunId, setStitchRunId] = useState(0);
  const [gating, setGating] = useState(false);
  const [draftChecking, setDraftChecking] = useState(false);
  const [stillOpen, setStillOpen] = useState(false);
  const [stillReturnScreen, setStillReturnScreen] = useState<Screen>('basket');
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
        setStillOpen(false);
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
    setBasketName(ownerName);
    setStillReturnScreen('basket');
    setGating(true);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    try {
      const [outcome] = await Promise.all([
        stitch(rambleText, { demo: scripted }),
        delay(reduced ? 100 : 700),
      ]);
      setGating(false);

      if (!outcome.ok) {
        setStillOpen(true);
        return;
      }

      const nextLabel: CareLabel = {
        ...outcome.label,
        owner: ownerName || outcome.label.owner || 'Me',
        mine: outcome.label.mine.length > 0 ? [...outcome.label.mine].slice(0, 2) : ['listen'],
        loopIn: { kind: 'none' },
      };
      setLabel(nextLabel);
      setStitchRunId((n) => n + 1);
      setScreen('stitch');
    } catch {
      setGating(false);
      setStillOpen(true);
    }
  }

  function handleJustVibes(ownerName: string) {
    setBasketName(ownerName === 'Me' ? '' : ownerName);
    const nextLabel: CareLabel = {
      ...demo.VIBES_LABEL,
      owner: ownerName || demo.VIBES_LABEL.owner,
      mine: [...demo.VIBES_LABEL.mine].slice(0, 2),
      loopIn: { kind: 'none' },
      source: 'vibes',
    };
    setLabel(nextLabel);
    setStitchRunId((n) => n + 1);
    setScreen('stitch');
  }

  async function handleApproveDraft(edited: CareLabel) {
    setDraftChecking(true);
    setStillReturnScreen('stitch');
    try {
      const result = await checkDraft(edited, { demo: scripted });
      setDraftChecking(false);
      if (!result.ok) {
        setStillOpen(true);
        return;
      }
      setLabel(edited);
      setScreen('swap');
    } catch {
      setDraftChecking(false);
      setStillOpen(true);
    }
  }

  function handleSaveToClothesline(tagToSave: CareLabel) {
    const saved = saveFriendLabel(tagToSave);
    const updated = getAllFriends();
    setFriends(updated);
    setActiveFriendId(saved.id);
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

  function handleNavigate(next: Screen) {
    setStillOpen(false);
    setGating(false);
    if (sharedLabel) {
      setSharedLabel(null);
      clearUrlFragment();
    }
    if (next === 'move' && !activeFriend && friends.length > 0) {
      setActiveFriendId(friends[0].id);
    }
    setScreen(next);
  }

  const showDemoBadge = scripted && !cleanParam;
  const isStillActive = stillOpen || safetyOpen;

  return (
    <Shell
      screen={screen}
      onNavigate={handleNavigate}
      onOpenSafety={() => setSafetyOpen(true)}
      showDemoBadge={showDemoBadge}
      isStill={isStillActive}
      hidePager={Boolean(sharedLabel) || gating || isStillActive}
    >
      {gating ? (
        <section className="screen screen-checking" aria-live="polite" data-testid="screen-checking">
          <Peggy pose="idle" size={112} />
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
              initialName={basketName}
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
            />
          )}
          {screen === 'swap' && (
            <SwapScreen
              label={label}
              scripted={scripted}
              onSaveToClothesline={handleSaveToClothesline}
            />
          )}
          {screen === 'clothesline' && (
            <ClotheslineScreen
              friends={friends}
              onSelectFriend={handleSelectFriend}
            />
          )}
          {screen === 'move' && activeFriend && (
            <MoveScreen
              friend={activeFriend}
              onToggleDidIt={handleToggleDidIt}
              onOpenSafety={() => setSafetyOpen(true)}
            />
          )}
        </div>
      )}

      {stillOpen && (
        <StillScreen
          onBack={() => {
            setStillOpen(false);
            setScreen(stillReturnScreen);
          }}
        />
      )}

      <SafetySheet open={safetyOpen} onClose={() => setSafetyOpen(false)} />
    </Shell>
  );
}
