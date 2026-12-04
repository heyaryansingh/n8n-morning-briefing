#!/usr/bin/env node
/**
 * Health check utility for n8n morning briefing workflow.
 * Validates workflow configuration and dependency availability.
 *
 * Usage:
 *   node scripts/health-check.js
 */

const fs = require('fs');
const path = require('path');

const WORKFLOW_DIR = path.join(__dirname, '..', 'workflows');

/** Parse every workflow in workflows/ (the repo ships several, not one file). */
function loadWorkflows() {
  const files = fs.existsSync(WORKFLOW_DIR)
    ? fs.readdirSync(WORKFLOW_DIR).filter(f => f.endsWith('.json'))
    : [];
  return files.map(f => ({ file: f, workflow: JSON.parse(fs.readFileSync(path.join(WORKFLOW_DIR, f), 'utf8')) }));
}

/**
 * Check workflow files exist and are valid JSON
 */
function checkWorkflowFile() {
  console.log('🔍 Checking workflow files...');

  try {
    const workflows = loadWorkflows();
    if (workflows.length === 0) {
      console.error('❌ No workflow files found in workflows/');
      return false;
    }
    let ok = true;
    for (const { file, workflow } of workflows) {
      if (!workflow.nodes || !Array.isArray(workflow.nodes) || !workflow.connections) {
        console.error(`❌ ${file}: invalid structure (needs nodes array and connections)`);
        ok = false;
      } else {
        console.log(`✅ ${file} valid (${workflow.nodes.length} nodes)`);
      }
    }
    return ok;
  } catch (error) {
    console.error(`❌ Workflow file parsing failed: ${error.message}`);
    return false;
  }
}

/**
 * Check required environment variables
 */
function checkEnvVariables() {
  console.log('\n🔍 Checking environment variables...');

  // Names match the $env.* vars the workflows actually read (see .env.example).
  // The AI chain is Claude -> OpenAI -> Gemini, so any one key is enough.
  const aiKeys = ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY'];
  const optional = ['GMAIL_ACCESS_TOKEN', 'OUTLOOK_ACCESS_TOKEN', 'SLACK_BOT_TOKEN', 'SLACK_CHANNEL'];

  const setAi = aiKeys.filter(v => process.env[v]);
  const allRequired = setAi.length > 0;
  if (allRequired) {
    console.log(`✅ AI provider key set: ${setAi.join(', ')}`);
  } else {
    console.error(`❌ Need at least one AI provider key: ${aiKeys.join(', ')}`);
  }

  for (const varName of optional) {
    if (!process.env[varName]) {
      console.warn(`⚠️  Optional environment variable not set: ${varName}`);
    } else {
      console.log(`✅ ${varName} is set`);
    }
  }

  return allRequired;
}

/**
 * Check node dependencies
 */
function checkDependencies() {
  console.log('\n🔍 Checking dependencies...');

  try {
    const packageJson = require('../package.json');

    if (!packageJson.dependencies) {
      console.warn('⚠️  No dependencies listed in package.json');
      return true;
    }

    const deps = Object.keys(packageJson.dependencies);
    let allInstalled = true;

    for (const dep of deps) {
      try {
        require.resolve(dep);
        console.log(`✅ ${dep} installed`);
      } catch (error) {
        console.error(`❌ ${dep} not installed`);
        allInstalled = false;
      }
    }

    return allInstalled;
  } catch (error) {
    console.error(`❌ Could not read package.json: ${error.message}`);
    return false;
  }
}

/**
 * Check workflow node types
 */
function checkNodeTypes() {
  console.log('\n🔍 Checking workflow node types...');

  try {
    const nodeTypes = new Set();
    for (const { workflow } of loadWorkflows()) {
      for (const node of workflow.nodes || []) {
        nodeTypes.add(node.type);
      }
    }

    console.log(`Found ${nodeTypes.size} unique node types:`);
    for (const type of nodeTypes) {
      console.log(`  - ${type}`);
    }

    return true;
  } catch (error) {
    console.error(`❌ Could not analyze node types: ${error.message}`);
    return false;
  }
}

/**
 * Generate health report
 */
function generateReport(results) {
  console.log('\n' + '='.repeat(50));
  console.log('📊 Health Check Report');
  console.log('='.repeat(50));

  const passed = results.filter(r => r.passed).length;
  const total = results.length;

  console.log(`\n${passed}/${total} checks passed\n`);

  if (passed === total) {
    console.log('✅ All checks passed! Workflow is ready to deploy.');
    process.exit(0);
  } else {
    console.log('❌ Some checks failed. Please fix the issues above.');
    process.exit(1);
  }
}

// Run all checks
const results = [
  { name: 'Workflow File', passed: checkWorkflowFile() },
  { name: 'Environment Variables', passed: checkEnvVariables() },
  { name: 'Dependencies', passed: checkDependencies() },
  { name: 'Node Types', passed: checkNodeTypes() },
];

generateReport(results);
