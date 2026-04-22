#!/usr/bin/env node

/**
 * Security script to check staged Git changes for potential secrets before commit.
 * Based on MI_OAXACA implementation with enhancements for las_salsas_dona_mary.
 */

import { execSync } from 'child_process';
import fs from 'fs';

const SECRET_PATTERNS = [
  // AWS Access Keys
  {
    pattern: /AKIA[0-9A-Z]{16}/g,
    description: 'AWS Access Key ID'
  },
  // Private Keys
  {
    pattern: /-----BEGIN (RSA|DSA|EC|OPENSSH) PRIVATE KEY-----/g,
    description: 'Private Key'
  },
  // GitHub Tokens
  {
    pattern: /ghp_[A-Za-z0-9]{36}/g,
    description: 'GitHub Personal Access Token'
  },
  // Stripe Secret Keys
  {
    pattern: /sk_(live|test)_[A-Za-z0-9]{16,}/g,
    description: 'Stripe Secret Key'
  },
  // Generic API key patterns
  {
    pattern: /(api[_-]?key|secret[_-]?key|auth[_-]?token)\s*[:=]\s*['""][a-zA-Z0-9_\-]{20,}['"]/gi,
    description: 'Generic API Key Assignment'
  },
  // Database URLs with credentials
  {
    pattern: /[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[a-zA-Z0-9_]+:[a-zA-Z0-9_]+@[a-zA-Z0-9.-]+/g,
    description: 'Database URL with credentials'
  },
  // JWT Tokens
  {
    pattern: /eyJ[A-Za-z0-9_-]*\.eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]*/g,
    description: 'JWT Token'
  },
  // Next Auth Secret
  {
    pattern: /(NEXTAUTH_SECRET|JWT_SECRET)\s*[:=]\s*['""][^'"]{20,}['"]/gi,
    description: 'NextAuth/JWT Secret'
  },
  // Google OAuth secrets  
  {
    pattern: /(GOOGLE_ID|GOOGLE_SECRET)\s*[:=]\s*['""][^'"]{20,}['"]/gi,
    description: 'Google OAuth Credentials'
  },
  // Resend API Key
  {
    pattern: /re_[A-Za-z0-9]{20,}/g,
    description: 'Resend API Key'
  }
];

const EXCLUDED_FILES = [
  '.env.example',
  'package-lock.json',
  'bun.lock',
  'yarn.lock',
  '.git/',
  'node_modules/',
  '.next/',
  'dist/',
  'build/'
];

function getStagedFiles() {
  try {
    const output = execSync('git diff --cached --name-only', { encoding: 'utf8' });
    return output.trim().split('\n').filter(file => file.trim() !== '');
  } catch {
    console.error('Error getting staged files');
    return [];
  }
}

function getStagedContent(filename) {
  try {
    const output = execSync(`git show :${filename}`, { encoding: 'utf8' });
    return output;
  } catch {
    // File might be new or deleted
    if (fs.existsSync(filename)) {
      return fs.readFileSync(filename, 'utf8');
    }
    return '';
  }
}

function checkForSecrets(content, filename) {
  const violations = [];
  
  for (const { pattern, description } of SECRET_PATTERNS) {
    const matches = content.match(pattern);
    if (matches) {
      for (const match of matches) {
        violations.push({
          file: filename,
          description,
          match: match.substring(0, 50) + (match.length > 50 ? '...' : ''),
          line: findLineNumber(content, match)
        });
      }
    }
  }
  
  return violations;
}

function findLineNumber(content, match) {
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(match)) {
      return i + 1;
    }
  }
  return 1;
}

function shouldCheckFile(filename) {
  return !EXCLUDED_FILES.some(excluded => 
    filename.includes(excluded) || filename.startsWith(excluded)
  );
}

function main() {
  console.log('🔍 Scanning staged files for potential secrets...');
  
  const stagedFiles = getStagedFiles();
  
  if (stagedFiles.length === 0) {
    console.log('ℹ️  No staged files to check.');
    return;
  }
  
  let totalViolations = 0;
  const allViolations = [];
  
  for (const filename of stagedFiles) {
    if (!shouldCheckFile(filename)) {
      continue;
    }
    
    const content = getStagedContent(filename);
    if (!content) {
      continue;
    }
    
    const violations = checkForSecrets(content, filename);
    if (violations.length > 0) {
      allViolations.push(...violations);
      totalViolations += violations.length;
    }
  }
  
  if (totalViolations === 0) {
    console.log('✅ No potential secrets detected in staged files.');
    return;
  }
  
  console.log(`\n❌ Found ${totalViolations} potential secret(s) in staged files:\n`);
  
  for (const violation of allViolations) {
    console.log(`📁 ${violation.file}:${violation.line}`);
    console.log(`   Type: ${violation.description}`);
    console.log(`   Match: ${violation.match}`);
    console.log('');
  }
  
  console.log('🚫 Commit blocked. Please remove secrets before committing.');
  console.log('💡 Consider using environment variables or .env files (which are gitignored).');
  
  process.exit(1);
}

main();