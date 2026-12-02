import { SceneWorld } from './world/SceneWorld';
import { TelemetryHUD } from './ui/TelemetryHUD';
import { ProjectDrawer } from './ui/ProjectDrawer';
import { Recruiter2DView } from './ui/Recruiter2DView';
import { TacticalMapModal } from './ui/TacticalMapModal';
import { LaunchPreloader } from './ui/LaunchPreloader';

export function App() {
  return (
    <main className="relative w-full h-full overflow-hidden">
      <SceneWorld />
      <LaunchPreloader />
      <TelemetryHUD />
      <ProjectDrawer />
      <TacticalMapModal />
      <Recruiter2DView />
    </main>
  );
}

export default App;
