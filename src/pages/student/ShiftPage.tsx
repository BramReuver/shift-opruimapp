import { StudentShell } from '../../components/StudentShell';
import { GearFlow } from '../../components/GearFlow';
import { Timer } from '../../components/Timer';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';

export function ShiftPage() {
  const { files, state, dispatch, loading } = useStudent();
  if (loading) return <StudentShell step="/schakelen"><p className="wrap">Even laden…</p></StudentShell>;
  return (
    <StudentShell step="/schakelen">
      <div className="wrap">
        <GearFlow
          files={files}
          decisions={state.decisions}
          gear={state.currentGear}
          done={state.gearsDone}
          onGear={(gear) => dispatch({ type: 'gear', gear })}
          onGearDone={(gear) => dispatch({ type: 'gearDone', gear })}
          onDecide={(ids, decision) => dispatch({ type: 'decide', ids, decision })}
          onUndo={() => dispatch({ type: 'undo' })}
          history={state.history}
          onFinish={() => navigate('/overzicht')}
          timer={<Timer enabled={state.timer.enabled} startedAt={state.timer.startedAt} seconds={state.timer.seconds} onToggle={(on) => dispatch({ type: 'timer', enabled: on })} />}
        />
      </div>
    </StudentShell>
  );
}
