import usePageTitle from '../hooks/usePageTitle'
import ControlsDemo from './dynamic/Controls'
import ListsDemo from './dynamic/Lists'
import { DialogsDemo, TabsDemo } from './dynamic/Overlays'
import TimingDemo from './dynamic/Timing'

export default function DynamicUi() {
  usePageTitle('Dynamic UI')
  return (
    <section>
      <h1>Dynamic UI</h1>
      <TabsDemo />
      <DialogsDemo />
      <ControlsDemo />
      <ListsDemo />
      <TimingDemo />
    </section>
  )
}
