import type { Meta, StoryObj } from '@storybook/react-vite'
import { useTranslation } from 'react-i18next'

import { WorkspaceInspector, WorkspaceLog } from './workspace-inspection'
import { WorkspacePanels } from './workspace-panels'

function WorkspaceExample() {
  const { t } = useTranslation('assetWorkspaces')
  return (
    <WorkspacePanels
      className="h-72"
      label={t('runs')}
      resizeLabel={t('resize')}
      panes={[
        {
          id: 'log',
          label: t('logs'),
          size: 60,
          content: (
            <WorkspaceLog
              entries={[
                {
                  id: 'run-1',
                  time: '09:42:00',
                  level: 'INFO',
                  text: t('logStart'),
                },
              ]}
              label={t('logs')}
              empty={t('noLogs')}
            />
          ),
        },
        {
          id: 'detail',
          label: t('inspector'),
          size: 40,
          content: (
            <WorkspaceInspector
              entries={[{ id: 'branch', term: t('branch'), value: 'main' }]}
            />
          ),
        },
      ]}
    />
  )
}

const meta = {
  title: 'VERIX/Workspace/Resizable panes',
  component: WorkspaceExample,
} satisfies Meta<typeof WorkspaceExample>
export default meta

export const RunInspection: StoryObj<typeof meta> = {}
