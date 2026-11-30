/**
 * Git Command Builder Tool
 * Generates inert Git command recipes for branches, commits, resets, remotes
 * and stashes. The builder never executes generated commands.
 *
 * Generated commands are quoted for either POSIX shells (bash/zsh) or
 * PowerShell. Windows cmd.exe is not supported because its quoting rules
 * differ. Every user-supplied ref name is validated; free-text messages are
 * single-quoted for the selected shell.
 */

export const GIT_SHELLS = ['POSIX shell (bash/zsh)', 'PowerShell'];
export const GIT_DEFAULT_SHELL = GIT_SHELLS[0];

export const GIT_FIELDS = {
  branchName: {
    label: 'Branch name',
    default: 'feature/new-tool',
    placeholder: 'feature/my-change',
    hint: 'Letters, numbers, dot, underscore, hyphen and slash. Cannot start with a hyphen or contain "..".',
  },
  commitMessage: {
    label: 'Commit message',
    default: 'feat: implement new developer tool',
    placeholder: 'feat: describe the change',
    hint: 'Single-line text. Generated as a quoted argument; newlines are rejected.',
  },
  pathspec: {
    label: 'Files to stage',
    default: '.',
    placeholder: 'src/main.js',
    hint: 'Use . for every change. The -- separator ends option parsing, so option-like paths are not read as flags.',
  },
  remote: {
    label: 'Remote name',
    default: 'origin',
    placeholder: 'origin',
    hint: 'Remote names accept letters, numbers, dot, underscore and hyphen.',
  },
  baseBranch: {
    label: 'Base branch',
    default: 'main',
    placeholder: 'main',
    hint: 'Branch that the fetch/reset or pull command targets.',
  },
  stashMessage: {
    label: 'Stash message',
    default: 'Work in progress',
    placeholder: 'Work in progress',
    hint: 'Single-line description stored with the stash entry.',
  },
};

export function isValidBranchName(value) {
  if (!value || value !== value.trim() || value.length > 244) return false;
  if (value.startsWith('-') || value.startsWith('.')) return false;
  if (value.endsWith('/') || value.endsWith('.') || value.endsWith('.lock'))
    return false;
  if (value.includes('..') || value.includes('@{') || value.includes('//'))
    return false;
  if (/[\s~^:?*[\\\x00-\x1f\x7f]/.test(value)) return false;
  return value
    .split('/')
    .every(
      (segment) =>
        segment.length > 0 && !segment.startsWith('.') && segment !== '',
    );
}

export function isValidRemoteName(value) {
  if (!value || value === '.' || value === '..') return false;
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value);
}

export function quoteShell(value, shell = GIT_DEFAULT_SHELL) {
  if (shell === 'PowerShell') {
    return `'${String(value).replace(/'/g, "''")}'`;
  }
  return `'${String(value).replace(/'/g, "'\\''")}'`;
}

function requireBranch(value, label) {
  if (!isValidBranchName(value)) {
    throw new Error(
      `${label} is not a valid Git branch name. Use a name such as feature/example.`,
    );
  }
  return value;
}

function requireRemote(value) {
  if (!isValidRemoteName(value)) {
    throw new Error(
      'Remote name is not valid. Use a name such as origin (letters, numbers, dot, underscore or hyphen).',
    );
  }
  return value;
}

function requireMessage(value, label) {
  if (!value || !value.trim()) {
    throw new Error(`${label} cannot be empty.`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(
      `${label} must be a single line without control characters.`,
    );
  }
  if (value.length > 1000) {
    throw new Error(`${label} must be 1000 characters or fewer.`);
  }
  return value;
}

function stagePathspec(value, shell) {
  if (!value || !value.trim()) {
    throw new Error(
      'Files to stage cannot be empty. Use . to stage every change.',
    );
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(
      'Files to stage must be a single line without control characters.',
    );
  }
  if (value === '.') return '.';
  return quoteShell(value, shell);
}

export const GIT_WORKFLOWS = [
  {
    id: 'feature-branch',
    name: 'Create & Push New Feature Branch',
    classification: 'Remote modification',
    destructive: false,
    explanation:
      'Creates a local branch, stages the selected paths (or every change with .), commits the staged files and pushes the new branch to a remote.',
    fields: ['branchName', 'commitMessage', 'pathspec', 'remote'],
    build({ branchName, commitMessage, pathspec, remote }, shell) {
      return [
        `git checkout -b ${requireBranch(branchName, 'Branch name')}`,
        `git add -- ${stagePathspec(pathspec, shell)}`,
        `git commit -m ${quoteShell(requireMessage(commitMessage, 'Commit message'), shell)}`,
        `git push -u ${requireRemote(remote)} ${branchName}`,
      ];
    },
  },
  {
    id: 'undo-last-commit',
    name: 'Undo Last Commit (Keep Changes in Working Directory)',
    classification: 'Local history modification',
    destructive: false,
    explanation:
      'Moves HEAD back one commit while leaving the committed changes staged in the working tree. The commit object remains recoverable until Git garbage collection.',
    fields: [],
    build() {
      return ['git reset --soft HEAD~1'];
    },
  },
  {
    id: 'discard-changes',
    name: 'Discard All Local Uncommitted Changes',
    classification: 'Potentially destructive',
    destructive: true,
    explanation:
      'Restores tracked files to HEAD and removes untracked files and directories. Uncommitted work is permanently lost unless it was stashed or copied elsewhere.',
    warning:
      'DANGER: This permanently discards all unstaged edits and untracked files.',
    saferAlternative:
      'Run git stash push -u -m "Work in progress" instead when the changes may still be needed.',
    fields: [],
    build() {
      return ['git restore .', 'git clean -fd'];
    },
  },
  {
    id: 'hard-reset-remote',
    name: 'Hard Reset to Remote Main',
    classification: 'Potentially destructive',
    destructive: true,
    explanation:
      'Fetches the selected remote, then moves the current branch to the remote base branch and discards every local difference, including unpushed commits.',
    warning:
      'DANGER: Overwrites local branch and permanently destroys unpushed commits.',
    saferAlternative:
      'Use git reset --keep or create a backup branch before resetting so local commits remain reachable.',
    fields: ['remote', 'baseBranch'],
    build({ remote, baseBranch }, shell) {
      void shell;
      return [
        `git fetch ${requireRemote(remote)}`,
        `git reset --hard ${requireRemote(remote)}/${requireBranch(baseBranch, 'Base branch')}`,
      ];
    },
  },
  {
    id: 'stash-pull',
    name: 'Stash Work & Pull Latest',
    classification: 'Working-tree modification',
    destructive: false,
    explanation:
      'Stores local changes in a named stash, rebases the current branch onto the selected remote base branch, then restores the stash.',
    fields: ['stashMessage', 'remote', 'baseBranch'],
    build({ stashMessage, remote, baseBranch }, shell) {
      return [
        `git stash save ${quoteShell(requireMessage(stashMessage, 'Stash message'), shell)}`,
        `git pull --rebase ${requireRemote(remote)} ${requireBranch(baseBranch, 'Base branch')}`,
        'git stash pop',
      ];
    },
  },
];

const shellNote = (shell) =>
  shell === 'PowerShell'
    ? 'Generated for PowerShell single-quote rules. cmd.exe is not supported.'
    : 'Generated for POSIX shells (bash/zsh). cmd.exe is not supported.';

export const gitCommandTool = {
  id: 'git-command-builder',
  name: 'Git Command Builder',
  category: 'DevOps',
  symbol: '🌿⚡',
  desc: 'Build reviewed Git command recipes for branches, commits, resets, remotes and stashes, with quoting and destructive-action warnings.',
  actions: ['Generate Commands'],
  example: 'Feature Branch',
  options: [
    {
      id: 'workflow',
      label: 'Git Workflow Recipe',
      type: 'select',
      choices: GIT_WORKFLOWS.map((workflow) => workflow.name),
      default: GIT_WORKFLOWS[0].name,
    },
    {
      id: 'shell',
      label: 'Shell dialect',
      type: 'select',
      choices: GIT_SHELLS,
      default: GIT_DEFAULT_SHELL,
    },
    ...Object.entries(GIT_FIELDS).map(([id, field]) => ({
      id,
      label: field.label,
      type: 'text',
      default: field.default,
      hint: field.hint,
    })),
  ],
  run: (input, action = 'Generate Commands', options = {}) => {
    void input;
    const workflowName = options.workflow || GIT_WORKFLOWS[0].name;
    const workflow =
      GIT_WORKFLOWS.find((item) => item.name === workflowName) ||
      GIT_WORKFLOWS.find((item) => item.id === workflowName);
    if (!workflow) {
      throw new Error(`Unknown Git workflow: ${workflowName}`);
    }
    const shellOption = options.shell;
    if (shellOption !== undefined && !GIT_SHELLS.includes(shellOption)) {
      throw new Error(`Unsupported shell dialect: ${shellOption}`);
    }
    const shell = shellOption || GIT_DEFAULT_SHELL;

    const params = {};
    for (const [id, field] of Object.entries(GIT_FIELDS)) {
      const supplied = options[id];
      params[id] = typeof supplied === 'string' ? supplied : field.default;
    }

    const commands = workflow.build(params, shell);
    const lines = [
      `# Git Workflow: ${workflow.name}`,
      `# Classification: ${workflow.classification}`,
    ];
    if (workflow.destructive) {
      lines.push(`# ⚠️ WARNING: ${workflow.warning}`);
      lines.push(`# Safer alternative: ${workflow.saferAlternative}`);
    } else {
      lines.push('# Safe workflow (does not destroy uncommitted history)');
    }
    lines.push(`# ${shellNote(shell)}`);
    lines.push('');
    lines.push(...commands);
    return lines.join('\n');
  },
};
