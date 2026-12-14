import React, { useEffect, useState, useSyncExternalStore } from 'react';
import type { ShotPrompt, Workspace } from '../types';
import type { ProjectProgressSummary } from '../services/projectProgress';
import type { TaskKind, TaskRecord } from '../services/taskCenter';
import { doneByDay, getJobHistory, jobsToday, subscribeJobHistory, type JobRecord } from '../services/jobHistory';
import { dialAngle, filmSteps, greeting, waitingItems, type WaitingItem } from '../services/homeSummary';
import { AddIcon, BoxIcon, ClapperboardIcon, FolderIcon, ImageIcon, InfoIcon, MusicNoteIcon, SettingsIcon, SparklesIcon, UploadIcon, VideoIcon, XIcon } from '../components/icons';
import type { Hue } from '../config/pageHues';

interface VividHomeProps {
  projectName: string;
  projectLine: string;
  shots: ShotPrompt[];
  timelineClipCount: number;
  apiKeyReady: boolean;
  tasks: TaskRecord[];
  progress: ProjectProgressSummary;
  recentProjects: React.ReactNode;
  providers: React.ReactNode;
  /** Progress by scene (audit A-033); left out when the project has no shots. */
  scenes?: React.ReactNode;
  onOpenProjectPicker: () => void;
  onNewProject: () => void;
  onOpenWorkspace: (workspace: Workspace) => void;
  onOpenSettings: () => void;
}

type Colour = Hue | 'red' | 'grey';

const KIND: Record<TaskKind | 'key', { name: string; hue: Colour; Icon: React.FC<{ className?: string }> }> = {
  image: { name: 'Pictures', hue: 'pink', Icon: ImageIcon },
  video: { name: 'Video', hue: 'blue', Icon: VideoIcon },
  audio: { name: 'Sound', hue: 'teal', Icon: MusicNoteIcon },
  export: { name: 'Export', hue: 'green', Icon: UploadIcon },
  upload: { name: 'Upload', hue: 'green', Icon: UploadIcon },
  analysis: { name: 'Analysis', hue: 'amber', Icon: BoxIcon },
  agent: { name: 'Assistant', hue: 'violet', Icon: BoxIcon },
  '3d': { name: '3D', hue: 'violet', Icon: BoxIcon },
  other: { name: 'Other', hue: 'violet', Icon: BoxIcon },
  key: { name: 'Settings', hue: 'amber', Icon: SettingsIcon },
};

const STATUS: Record<JobRecord['status'], { text: string; hue: Colour }> = {
  done: { text: 'Done', hue: 'green' },
  failed: { text: 'Failed', hue: 'red' },
  cancelled: { text: 'Cancelled', hue: 'grey' },
  interrupted: { text: 'Interrupted', hue: 'amber' },
};

const clock = (time: number) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const Tile: React.FC<{ hue: Colour; Icon: React.FC<{ className?: string }>; small?: boolean }> = ({ hue, Icon, small }) => (
  <span className={`vtile h-${hue}${small ? ' vtile--sm' : ''}`}><Icon className={small ? 'w-4 h-4' : 'w-5 h-5'} /></span>
);

const Card: React.FC<{ title: string; note?: string; tag?: string; className?: string; children: React.ReactNode }> = ({ title, note, tag, className = '', children }) => (
  <section className={`vcard ${className}`}>
    <header className="vcard__head">
      <div><h3>{title}</h3>{note && <p className="app-page__note">{note}</p>}</div>
      {tag && <span className="vpill">{tag}</span>}
    </header>
    {children}
  </section>
);

const Bar: React.FC<{ hue: Colour; percent: number }> = ({ hue, percent }) => (
  <div className="vbar"><span className={`h-${hue}`} style={{ width: `${percent}%` }} /></div>
);

/** Today's finished jobs on a 24 hour clock, one ring per kind of work. */
const Dial: React.FC<{ jobs: JobRecord[]; now: number }> = ({ jobs, now }) => {
  const centre = 120;
  const point = (radius: number, degrees: number) => {
    const rad = (degrees * Math.PI) / 180;
    return [centre + radius * Math.sin(rad), centre - radius * Math.cos(rad)] as const;
  };
  const ringOf = (kind: TaskKind) => (kind === 'video' ? 96 : kind === 'image' ? 76 : kind === 'audio' ? 56 : 108);
  const [handX, handY] = point(110, dialAngle(now));
  return (
    <svg className="vdial" viewBox="-20 -8 280 256" role="img" aria-label={`${jobs.length} jobs finished today, shown on a 24 hour clock`}>
      <circle className="vdial__face" cx={centre} cy={centre} r={114} />
      {[96, 76, 56].map((radius) => <circle key={radius} className="vdial__ring" cx={centre} cy={centre} r={radius} />)}
      <line className="vdial__hand" x1={centre} y1={centre} x2={handX} y2={handY} />
      {jobs.map((job) => {
        const [x, y] = point(ringOf(job.kind), dialAngle(job.finishedAt));
        return <circle key={job.id} className={`vdial__dot h-${job.status === 'failed' ? 'red' : KIND[job.kind].hue}`} cx={x} cy={y} r={5}><title>{`${clock(job.finishedAt)} ${job.label}`}</title></circle>;
      })}
      <circle className="vdial__hub" cx={centre} cy={centre} r={32} />
      <text className="vdial__time" x={centre} y={centre + 2}>{clock(now)}</text>
      <text className="vdial__small" x={centre} y={centre + 16}>Now</text>
      {([['00', 0], ['06', 90], ['12', 180], ['18', 270]] as const).map(([label, degrees]) => {
        const [x, y] = point(124, degrees);
        return <text key={label} className="vdial__small" x={x} y={y + 3}>{label}</text>;
      })}
    </svg>
  );
};

const useNow = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
};

const VividHome: React.FC<VividHomeProps> = (props) => {
  const history = useSyncExternalStore(subscribeJobHistory, getJobHistory, getJobHistory);
  const clockNow = useNow();
  // A job that finished since the last tick must not look like it is from the future.
  const now = Math.max(clockNow, history[0]?.finishedAt ?? 0);
  const today = jobsToday(history, now);
  const failedToday = today.filter((job) => job.status === 'failed').length;
  const running = props.tasks.filter((task) => task.status === 'running' || task.status === 'queued').length;
  const waiting = waitingItems({ shots: props.shots, tasks: props.tasks, apiKeyReady: props.apiKeyReady });
  const steps = filmSteps(props.shots, props.timelineClipCount);
  const filmed = steps.find((step) => step.id === 'video');
  const week = doneByDay(history, 7, now);
  const weekTotal = week.reduce((sum, day) => sum + day.count, 0);
  const weekTop = Math.max(1, ...week.map((day) => day.count));
  const hours = Array.from({ length: 8 }, (_, i) => today.filter((job) => Math.floor(new Date(job.finishedAt).getHours() / 3) === i).length);
  const hourTop = Math.max(1, ...hours);

  const act = (item: WaitingItem) => {
    if (item.target === 'settings') props.onOpenSettings();
    else if (item.target === 'retry') void props.tasks.find((task) => task.id === item.taskId)?.retry?.();
    else props.onOpenWorkspace(item.target);
  };

  const stats: Array<{ label: string; value: React.ReactNode; note: string; hue: Colour; Icon: React.FC<{ className?: string }>; chart: React.ReactNode }> = [
    {
      label: 'Jobs today', value: today.length, note: running ? `${running} running now` : 'Nothing running now', hue: 'violet', Icon: SparklesIcon,
      chart: <div className="vspark" aria-hidden="true">{hours.map((count, i) => <span key={i} className="h-violet" style={{ height: `${8 + (count / hourTop) * 24}px` }} />)}</div>,
    },
    {
      label: 'Waiting for you', value: waiting.length, note: waiting[0]?.title ?? 'Nothing is waiting', hue: 'amber', Icon: InfoIcon,
      chart: <div className="vsplit" aria-hidden="true">{(waiting.length ? waiting : [null]).map((item, i) => <span key={i} className={`h-${item ? KIND[item.kind].hue : 'grey'}`} />)}</div>,
    },
    {
      label: 'Failed today', value: failedToday, note: failedToday ? 'See the list below' : 'No failed jobs', hue: 'red', Icon: XIcon,
      chart: (
        <div className="vsplit" aria-hidden="true">
          {today.length === 0 && <span className="h-grey" />}
          {failedToday > 0 && <span className="h-red" style={{ flex: failedToday }} />}
          {today.length > failedToday && <span className="h-green" style={{ flex: today.length - failedToday }} />}
        </div>
      ),
    },
    {
      label: 'Shots filmed', value: <>{filmed?.done ?? 0} <small>/ {filmed?.total ?? 0}</small></>, note: filmed?.total ? `${filmed.percent}% of the open project` : 'No shots yet', hue: 'teal', Icon: ClapperboardIcon,
      chart: <Bar hue="teal" percent={filmed?.percent ?? 0} />,
    },
  ];

  return (
    <div className="app-page-scroll">
      <div className="vhome">
        <header className="app-page__head">
          <div>
            <h2 className="vhome__title">{greeting(new Date(now).getHours())}</h2>
            <p className="app-page__note">{new Date(now).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })} · {today.length} {today.length === 1 ? 'job' : 'jobs'} finished or stopped today</p>
          </div>
          <div className="vactions">
            <button type="button" className="app-button app-secondary" onClick={props.onOpenProjectPicker}><FolderIcon className="w-4 h-4" /> Open project folder</button>
            <button type="button" className="app-button app-primary" onClick={props.onNewProject}><AddIcon className="w-4 h-4" /> New project</button>
          </div>
        </header>

        <div className="vstats">
          {stats.map((stat) => (
            <section key={stat.label} className="vcard vstat">
              <div className="vstat__label"><Tile hue={stat.hue} Icon={stat.Icon} /><span>{stat.label}</span></div>
              <strong>{stat.value}</strong>
              <p className="app-page__note vclip">{stat.note}</p>
              <div className="vstat__chart">{stat.chart}</div>
            </section>
          ))}
        </div>

        <div className="vrow vrow--main">
          <Card title="Production today" note="Finished jobs on one clock. Each ring is a kind of work." tag="Today">
            <div className="vtoday">
              <Dial jobs={today} now={now} />
              <div className="vfeed">
                {today.length === 0 && <p className="app-page__note">No job has finished today. Pictures, clips, recordings and exports show up here.</p>}
                {today.slice(0, 6).map((job) => (
                  <div key={job.id} className="vfeed__row">
                    <time>{clock(job.finishedAt)}</time>
                    <Tile small hue={KIND[job.kind].hue} Icon={KIND[job.kind].Icon} />
                    <span className="vclip" title={job.label}><b>{KIND[job.kind].name}</b> {job.label}</span>
                    <span className={`vchip h-${STATUS[job.status].hue}`}>{STATUS[job.status].text}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
          <Card title="Waiting for you" tag={`${waiting.length} open`}>
            {waiting.length === 0 && <p className="app-page__note">Nothing needs you right now.</p>}
            {waiting.slice(0, 4).map((item) => (
              <article key={item.id} className="vtodo">
                <Tile hue={KIND[item.kind].hue} Icon={KIND[item.kind].Icon} />
                <div className="vtodo__main">
                  <b className="vclip" title={item.title}>{item.title}</b>
                  <p className="app-page__note vclip" title={item.detail}>{item.detail}</p>
                </div>
                <button type="button" className="app-button app-primary text-xs" onClick={() => act(item)}>{item.action}</button>
              </article>
            ))}
          </Card>
        </div>

        <div className="vrow vrow--three">
          <Card title="Film progress" note={props.projectLine} tag={props.projectName}>
            {steps.map((step) => {
              const kind = KIND[step.id === 'pictures' ? 'image' : step.id === 'video' ? 'video' : 'export'];
              return (
                <div key={step.id} className="vstep">
                  <Tile small hue={kind.hue} Icon={kind.Icon} />
                  <b>{step.label}</b>
                  <Bar hue={kind.hue} percent={step.percent} />
                  <span className="vpill">{step.done}/{step.total}</span>
                </div>
              );
            })}
            <button type="button" className="app-button app-secondary text-xs" onClick={() => props.onOpenWorkspace('PROJECT')}>Resume project</button>
          </Card>
          <Card title="Project readiness" note="Setup, production and delivery" tag="Open project">
            {([['Setup', props.progress.setup, 'violet'], ['Production', props.progress.production, 'pink'], ['Delivery', props.progress.delivery, 'green']] as const).map(([label, metric, hue]) => (
              <div key={label} className="vready">
                <div><b>{label}</b><span className="app-page__note">{metric.percent === null ? 'not started' : `${metric.percent}%`}</span></div>
                <Bar hue={hue} percent={metric.percent ?? 0} />
                <p className="app-page__note">{metric.detail}</p>
              </div>
            ))}
          </Card>
          <Card title="Made this week" note="Jobs that finished well, per day" tag="7 days">
            <p className="vbig">{weekTotal} <small>{weekTotal === 1 ? 'job' : 'jobs'}</small></p>
            <div className="vweek">
              {week.map((day, i) => {
                const hue = (['blue', 'violet', 'pink', 'teal', 'amber', 'green', 'violet'] as const)[i];
                return (
                  <div key={day.day}>
                    <b>{day.count}</b>
                    <span className={`h-${hue}`} style={{ height: `${6 + (day.count / weekTop) * 80}px` }} />
                    <small>{new Date(day.day).toLocaleDateString([], { weekday: 'short' })}</small>
                  </div>
                );
              })}
            </div>
            <p className="app-page__note">Counted on this computer from the day this page was added.</p>
          </Card>
        </div>

        {props.scenes && (
          <div className="vrow">
            <div className="vcard"><div className="text-xs mb-2" style={{ color: 'var(--app-muted)' }}>Progress by scene</div>{props.scenes}</div>
          </div>
        )}

        <div className="vrow vrow--two">
          <div className="vcard">{props.recentProjects}</div>
          <div className="vcard">{props.providers}</div>
        </div>
      </div>
    </div>
  );
};

export default VividHome;
