/**
 * githubClient.js
 * 
 * GitHub REST API client for serverless reading, parsing, and committing task Markdown files
 * directly to a private GitHub repository.
 */

import { base64ToUtf8, utf8ToBase64, parseAtomicTaskNote, parseInlineCheckboxes } from '../utils/vaultParserBrowser';

const GITHUB_API_BASE = 'https://api.github.com';

/**
 * Validates a GitHub Personal Access Token (PAT).
 */
export async function validateToken(token) {
  try {
    const res = await fetch(`${GITHUB_API_BASE}/user`, {
      headers: {
        Authorization: `token ${token}`,
        Accept: 'application/vnd.github.v3+json'
      }
    });
    if (!res.ok) return { valid: false, error: 'Invalid or expired GitHub Personal Access Token.' };
    const user = await res.json();
    return { valid: true, user: user.login };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

/**
 * Fetches directory listing for 1.active_projects recursively using Git Trees API (1 API request).
 */
export async function fetchVaultTree(token, owner, repo, branch = 'main') {
  const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`;
  const res = await fetch(url, {
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json'
    }
  });

  if (!res.ok) {
    const err = new Error(
      res.status === 401
        ? 'Your GitHub token is invalid or has expired. Please sign in with a new token.'
        : `Failed to fetch repository tree (HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}).`
    );
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  // Filter for files inside 1.active_projects/ ending with .md
  return (data.tree || []).filter(
    (item) => item.type === 'blob' && item.path.startsWith('1.active_projects/') && item.path.endsWith('.md')
  );
}

/**
 * Fetches and decodes a single Markdown file from GitHub API.
 */
export async function fetchFileContent(token, owner, repo, path) {
  const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/${path}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json'
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch file content for ${path}: ${res.statusText}`);
  }

  const fileData = await res.json();
  const rawText = base64ToUtf8(fileData.content);
  return {
    path: fileData.path,
    sha: fileData.sha,
    text: rawText
  };
}

/**
 * Fetches all tasks across 1.active_projects in the private repository.
 * Deduplicates inline checklist items that reference atomic task notes per GTD SOP.
 */
export async function fetchAllTasksFromGitHub(token, owner, repo) {
  const projectFiles = await fetchVaultTree(token, owner, repo);
  const tasks = [];

  // Parallel fetch for active project files
  const filePromises = projectFiles.map((file) =>
    fetchFileContent(token, owner, repo, file.path).catch((err) => {
      console.warn(`Skipping file ${file.path} due to error:`, err);
      return null;
    })
  );

  const fileResults = await Promise.all(filePromises);

  // Maps and sets for deduplication
  const atomicTaskMap = new Map();
  const atomicTaskRefs = new Set();
  const atomicTaskByProjectTitle = new Map();

  const inlineFiles = [];

  // Pass 1: Parse all atomic task notes first
  for (const item of fileResults) {
    if (!item) continue;
    const filename = item.path.split('/').pop();
    const pathParts = item.path.split('/');
    const projectName = pathParts.length > 2 ? pathParts[1] : 'General';

    if (filename.startsWith('task-')) {
      const task = parseAtomicTaskNote(item.path, item.text, item.sha);
      tasks.push(task);

      const cleanBase = filename.toLowerCase();
      const noExt = cleanBase.replace(/\.md$/, '');
      atomicTaskRefs.add(cleanBase);
      atomicTaskRefs.add(noExt);
      atomicTaskMap.set(cleanBase, task);
      atomicTaskMap.set(noExt, task);

      const normTitleKey = `${(task.project || projectName).toLowerCase()}:::${task.title.toLowerCase().trim()}`;
      atomicTaskByProjectTitle.set(normTitleKey, task);
    } else if (filename === 'project.md' || filename === 'plan.md') {
      inlineFiles.push(item);
    }
  }

  // Pass 2: Parse inline checkboxes and deduplicate
  for (const item of inlineFiles) {
    const pathParts = item.path.split('/');
    const projectName = pathParts.length > 2 ? pathParts[1] : 'General';
    const inlineTasks = parseInlineCheckboxes(item.text, item.path, projectName);

    for (const inlineTask of inlineTasks) {
      inlineTask.sha = item.sha;

      let matchedAtomicTask = null;

      // 1. Match via taskRef pointer
      if (inlineTask.taskRef) {
        const refLower = inlineTask.taskRef.toLowerCase();
        const refNoExt = refLower.replace(/\.md$/, '');
        if (atomicTaskRefs.has(refLower) || atomicTaskRefs.has(refNoExt)) {
          matchedAtomicTask = atomicTaskMap.get(refLower) || atomicTaskMap.get(refNoExt);
        }
      }

      // 2. Fallback match: same project and identical normalized title
      if (!matchedAtomicTask && inlineTask.title) {
        const normTitleKey = `${projectName.toLowerCase()}:::${inlineTask.title.toLowerCase().trim()}`;
        if (atomicTaskByProjectTitle.has(normTitleKey)) {
          matchedAtomicTask = atomicTaskByProjectTitle.get(normTitleKey);
        }
      }

      if (matchedAtomicTask) {
        // Safe status merge: if inline checkbox is checked, ensure atomic task reflects completion
        if (inlineTask.status === 'done' && matchedAtomicTask.status !== 'done') {
          matchedAtomicTask.status = 'done';
        }
        // Deduplicate: atomic task file already represents this item
        continue;
      }

      // Genuine standalone inline task without an atomic file
      tasks.push(inlineTask);
    }
  }

  return tasks;
}

/**
 * Commits a file update to the private GitHub repository via PUT /contents/{path}.
 */
export async function commitFileToGitHub(token, owner, repo, path, sha, contentText, commitMessage) {
  const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/${path}`;
  const base64Content = utf8ToBase64(contentText);

  const payload = {
    message: commitMessage,
    content: base64Content,
    branch: 'main'
  };

  if (sha) {
    payload.sha = sha;
  }

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(`GitHub Commit Failed: ${errorData.message || res.statusText}`);
  }

  const responseData = await res.json();
  return {
    success: true,
    sha: responseData.content.sha,
    commitSha: responseData.commit.sha
  };
}

/**
 * Finds the line of an inline task in the file as it is now.
 * The file may have changed since the dashboard loaded it, so the saved line number is trusted
 * only if that line still holds the same text. Otherwise the exact line is searched for; when it
 * appears more than once, the occurrence nearest the saved line number wins. Never falls back to
 * the line number alone, which could tick the wrong task.
 */
export function findInlineTaskLine(lines, lineIndex, rawLine) {
  const target = (rawLine || '').trim();
  if (!target) return -1;

  if (lineIndex !== undefined && lineIndex >= 0 && lineIndex < lines.length && lines[lineIndex].trim() === target) {
    return lineIndex;
  }

  let best = -1;
  lines.forEach((l, i) => {
    if (l.trim() !== target) return;
    if (best === -1 || Math.abs(i - (lineIndex ?? 0)) < Math.abs(best - (lineIndex ?? 0))) best = i;
  });
  return best;
}

/**
 * Applies a status to an inline checklist line.
 * done -> [x]; todo -> [ ]; doing / blocked -> [ ] plus a [status:: doing|blocked] field,
 * because a Markdown checkbox can only store done or not done.
 */
export function applyInlineStatus(line, status) {
  const mark = status === 'done' ? 'x' : ' ';
  let out = line.replace(/^(\s*[-*]\s*\[)[ xX](\])/, `$1${mark}$2`);
  const hasField = /\[status::\s*[^\]]+\]/i.test(out);

  if (status === 'doing' || status === 'blocked') {
    if (hasField) {
      out = out.replace(/\[status::\s*[^\]]+\]/i, `[status:: ${status}]`);
    } else {
      out = insertInlineField(out, `[status:: ${status}]`);
    }
  } else if (hasField) {
    out = out.replace(/\s*\[status::\s*[^\]]+\]/i, '');
  }
  return out;
}

/**
 * Inserts an inline [key:: value] field before any trailing HTML comments
 * (email-ref / gtask-id / task-ref), keeping the SOP's comment order intact.
 */
function insertInlineField(line, field) {
  const commentStart = line.search(/\s*<!--/);
  if (commentStart === -1) return `${line} ${field}`;
  return `${line.slice(0, commentStart)} ${field}${line.slice(commentStart)}`;
}

function setInlineField(line, key, value) {
  const re = new RegExp(`\\[${key}::\\s*[^\\]]+\\]`, 'i');
  if (re.test(line)) {
    return value
      ? line.replace(re, `[${key}:: ${value}]`)
      : line.replace(new RegExp(`\\s*\\[${key}::\\s*[^\\]]+\\]`, 'i'), '');
  }
  return value ? insertInlineField(line, `[${key}:: ${value}]`) : line;
}

/**
 * Safely updates an inline task checkbox inside project.md or plan.md without modifying other lines.
 * Returns the commit result plus the new line text and index, so the caller can keep its copy current.
 */
export async function updateInlineTaskInFile(token, owner, repo, filePath, lineIndex, rawLine, newStatus) {
  const fileData = await fetchFileContent(token, owner, repo, filePath);
  const lines = fileData.text.split(/\r?\n/);

  const targetIndex = findInlineTaskLine(lines, lineIndex, rawLine);
  if (targetIndex === -1) {
    throw new Error(`Task line not found in ${filePath}; the file changed since loading. Reload and try again.`);
  }

  lines[targetIndex] = applyInlineStatus(lines[targetIndex], newStatus);

  const updatedText = lines.join(fileData.text.includes('\r\n') ? '\r\n' : '\n');
  const commitMsg = `dashboard: set checklist item status to ${newStatus}`;
  const res = await commitFileToGitHub(token, owner, repo, filePath, fileData.sha, updatedText, commitMsg);
  return { ...res, rawLine: lines[targetIndex], lineIndex: targetIndex };
}

/**
 * Safely updates metadata properties of an inline task in project.md without modifying frontmatter or other sections.
 */
export async function updateInlineTaskPropertiesInFile(token, owner, repo, filePath, lineIndex, rawLine, updates) {
  const fileData = await fetchFileContent(token, owner, repo, filePath);
  const lines = fileData.text.split(/\r?\n/);

  const targetIndex = findInlineTaskLine(lines, lineIndex, rawLine);
  if (targetIndex === -1) {
    throw new Error(`Task line not found in ${filePath}; the file changed since loading. Reload and try again.`);
  }

  let line = lines[targetIndex];

  if (updates.status !== undefined) line = applyInlineStatus(line, updates.status);
  if (updates.priority) line = setInlineField(line, 'priority', updates.priority);
  if (updates.due !== undefined) line = setInlineField(line, 'due', updates.due);
  if (updates.assignee) line = setInlineField(line, 'assignee', updates.assignee);
  if (updates.repeat !== undefined) line = setInlineField(line, 'repeat', updates.repeat);

  lines[targetIndex] = line;
  const updatedText = lines.join(fileData.text.includes('\r\n') ? '\r\n' : '\n');
  const commitMsg = `dashboard: update checklist item properties`;
  const res = await commitFileToGitHub(token, owner, repo, filePath, fileData.sha, updatedText, commitMsg);
  return { ...res, rawLine: line, lineIndex: targetIndex };
}
