import { MotionConfig } from 'framer-motion';
import { CalculadoraPage } from './pages/CalculadoraPage';

export function App() {
  return (
    <MotionConfig reducedMotion="never">
      <CalculadoraPage />
    </MotionConfig>
  );
}

export default App;
