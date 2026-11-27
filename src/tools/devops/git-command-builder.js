/**
 * Git Command Builder Tool
 * Interactive Git command and workflow generator for branches, commits, merges,
 * remotes, and stashes with prominent warnings for destructive operations.
 */

export const GIT_WORKFLOWS = [
  {
    name: 'Create & Push New Feature Branch',
    destructive: false,
    commands: [
      'git checkout -b feature/new-tool',
      'git add .',
      'git commit -m "feat: implement new developer tool"',
      'git push -u origin feature/new-tool',
    ],
  },
  {
    name: 'Undo Last Commit (Keep Changes in Working Directory)',
    destructive: false,
    commands: ['git reset --soft HEAD~1'],
  },
  {
    name: 'Discard All Local Uncommitted Changes',
    destructive: true,
    warning:
      'DANGER: This permanently discards all unstaged edits and untracked files.',
    commands: ['git restore .', 'git clean -fd'],
  },
  {
    name: 'Hard Reset to Remote Main',
    destructive: true,
    warning:
      'DANGER: Overwrites local branch and permanently destroys unpushed commits.',
    commands: ['git fetch origin', 'git reset --hard origin/main'],
  },
  {
    name: 'Stash Work & Pull Latest',
    destructive: false,
    commands: [
      'git stash save "Work in progress"',
      'git pull --rebase origin main',
      'git stash pop',
    ],
  },
];

export const gitCommandTool = {
  id: 'git-command-builder',
  name: 'Git Command Builder',
  category: 'DevOps',
  symbol: '🌿⚡',
  desc: 'Interactive Git command builder with common workflow recipes and prominent destructive action warnings.',
  actions: ['Generate Commands'],
  example: 'Feature Branch',
  options: [
    {
      id: 'workflow',
      label: 'Git Workflow Recipe',
      type: 'select',
      choices: GIT_WORKFLOWS.map((w) => w.name),
      default: GIT_WORKFLOWS[0].name,
    },
  ],
  run: (input, action = 'Generate Commands', options = {}) => {
    const wfName = options.workflow || GIT_WORKFLOWS[0].name;
    const wf = GIT_WORKFLOWS.find((w) => w.name === wfName) || GIT_WORKFLOWS[0];

    let output = `# Git Workflow: ${wf.name}\n`;
    if (wf.destructive) {
      output += `# ⚠️ WARNING: ${wf.warning}\n\n`;
    } else {
      output += `# Safe workflow (does not destroy uncommitted history)\n\n`;
    }

    output += wf.commands.join('\n');
    return output;
  },
};
