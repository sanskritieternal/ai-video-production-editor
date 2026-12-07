import React from 'react';
import PresenceBar, { type PresenceBarProps } from '../components/PresenceBar';
import type { RecentProject } from '../types';

// Moved out of App.tsx (audit A-030): the Team page. It shows who is here, the recent projects as shared spaces, and the Project hub below.
export type TeamWorkspaceProps = {
  presence: PresenceBarProps['presence'];
  configuredCollaboratorCount: number;
  realtimeStatus: PresenceBarProps['realtimeStatus'];
  syncProvider: string | null;
  localUserName: string | null;
  activeWorkspace: PresenceBarProps['activeWorkspace'];
  activePhase: PresenceBarProps['activePhase'];
  activeShotNumber: PresenceBarProps['activeShotNumber'];
  selectedClipId: PresenceBarProps['selectedClipId'];
  locks: PresenceBarProps['locks'];
  latestAgentActivity: PresenceBarProps['latestAgentActivity'];
  recentProjects: RecentProject[];
  projectPath: string | null | undefined;
  onOpenRecentProject: (path: string) => void;
  /** The Project hub, drawn under the crew panel. */
  projectHub: React.ReactNode;
};

const TeamWorkspace: React.FC<TeamWorkspaceProps> = ({
  presence, configuredCollaboratorCount, realtimeStatus, syncProvider, localUserName, activeWorkspace, activePhase, activeShotNumber,
  selectedClipId, locks, latestAgentActivity, recentProjects, projectPath, onOpenRecentProject, projectHub,
}) => (
  <div className="team-workspace">
    <div className="team-workspace__head">
      <div>
        <h2 className="team-workspace__title">Team</h2>
        <p className="team-workspace__text">Who is here, what is shared, and how the crew talks. This layer sits next to the project, not inside it.</p>
      </div>
      <PresenceBar
        presence={presence}
        configuredCollaboratorCount={configuredCollaboratorCount}
        realtimeStatus={realtimeStatus}
        syncProvider={syncProvider}
        localUserName={localUserName}
        activeWorkspace={activeWorkspace}
        activePhase={activePhase}
        activeShotNumber={activeShotNumber}
        selectedClipId={selectedClipId}
        locks={locks}
        latestAgentActivity={latestAgentActivity}
      />
    </div>
    <div className="team-workspace__shared">
      <div className="team-workspace__label">Shared spaces</div>
      {recentProjects.length === 0 ? (
        <p className="team-workspace__empty">Projects you open appear here; the ones with a sync provider are shared with the crew.</p>
      ) : (
        <div className="team-workspace__spaces">
          {recentProjects.slice(0, 8).map((project) => (
            <button
              key={project.path}
              type="button"
              className={`team-space ${project.path === projectPath ? 'team-space--active' : ''}`}
              onClick={() => onOpenRecentProject(project.path)}
              title={project.path}
            >
              <span className="team-space__name">{project.name || project.path.split(/[\/]/).pop()}</span>
              <span className="team-space__meta">{project.path === projectPath ? 'Open now' : 'Open'}{syncProvider && project.path === projectPath ? ` · synced via ${syncProvider}` : ''}</span>
            </button>
          ))}
        </div>
      )}
    </div>
    {projectHub}
  </div>
);

export default TeamWorkspace;
