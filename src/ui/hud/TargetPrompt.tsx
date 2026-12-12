import { useSection } from '@/ui/context';

/** While focus fire is armed: what the next click does. */
export function TargetPrompt() {
  const builder = useSection('builder');
  if (!builder.targeting) return null;
  return (
    <div className="plate target-tip" role="status">
      <div className="cap">Focus fire</div>
      <div className="sub">Click an enemy. Esc cancels.</div>
    </div>
  );
}
