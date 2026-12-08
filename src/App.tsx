// STUB — owned by the flow slice.
import { Peggy } from './art/Peggy';
import { CareTag } from './components/CareTag';
import { DEMO_LABEL } from './demo';

export default function App() {
  return (
    <main style={{ padding: 24, display: 'grid', gap: 16, justifyItems: 'center' }}>
      <Peggy pose="idle" size={120} />
      <CareTag label={DEMO_LABEL} />
    </main>
  );
}
