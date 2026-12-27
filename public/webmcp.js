/* webmcp.js — Collaborative Documentary Studio WebMCP tools (/documentary/)
   Exposes doc_* tools via navigator.modelContext (WebMCP) and window.CedwynDocWebMCP.
   Read-only discovery + client-side handoff builder with editorial guardrail checks.
*/
(function () {
  'use strict';

  var BASE = '/documentary/';
  var MOVIE_RAW = 'https://raw.githubusercontent.com/unclehowell/cedwyn-movie/main/';
  var GUARD_RE = /\b(says|claims|according\s+to|hearsay|unverified|alleged|fraud|stolen|testimony|recollection|1547|1552|cedwyn\.bucklerfamily\.estate)\b/gi;

  function fetchJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' fetching ' + url);
      return r.json();
    });
  }

  function validateText(str) {
    var hits = [];
    var s = String(str || '');
    var m;
    GUARD_RE.lastIndex = 0;
    while ((m = GUARD_RE.exec(s)) !== null) {
      hits.push(m[0]);
    }
    return { ok: hits.length === 0, flagged: hits };
  }

  var HANDLERS = {
    doc_get_protocol: function () {
      return fetchJson(BASE + 'protocol.json');
    },
    doc_list_tasks: function (args) {
      args = args || {};
      return fetchJson(BASE + 'studio-tasks.json').then(function (board) {
        var list = (board.tasks || []).filter(function (t) {
          if (args.scene && String(t.scene).toLowerCase() !== String(args.scene).toLowerCase()) return false;
          if (args.stage && t.stage !== args.stage) return false;
          if (args.agent && String(t.recommended_agent).toLowerCase() !== String(args.agent).toLowerCase()) return false;
          if (args.status && t.status !== args.status) return false;
          if (args.budget && t.token_budget !== args.budget) return false;
          return true;
        });
        return {
          updated: board.updated,
          conductor: board.conductor,
          in_flight_renders: board.in_flight_renders || [],
          count: list.length,
          tasks: list
        };
      });
    },
    doc_get_scene_package: function (args) {
      args = args || {};
      var id = String(args.scene_id || '').trim().toUpperCase();
      if (!id) return Promise.resolve({ ok: false, error: 'scene_id required (e.g. F003A)' });
      return Promise.all([
        fetchJson(MOVIE_RAW + 'frames.json'),
        fetchJson(MOVIE_RAW + 'manifest.json')
      ]).then(function (pair) {
        var frames = (pair[0] && pair[0].items) || [];
        var frame = frames.find(function (f) { return String(f.id || '').toUpperCase() === id; }) || null;
        var filled = (pair[1] && pair[1].filled) || [];
        var entry = frame ? (filled.find(function (e) { return e.n === frame.n; }) || null) : null;
        return { ok: !!frame, scene_id: id, frame: frame, manifest_entry: entry };
      });
    },
    doc_get_agent_profile: function (args) {
      args = args || {};
      var ag = String(args.agent || '').trim().toLowerCase();
      return fetchJson(BASE + 'protocol.json').then(function (p) {
        var profs = p.agent_profiles || {};
        if (!ag) return { agents: profs };
        return { agent: ag, profile: profs[ag] || null };
      });
    },
    doc_build_handoff: function (args) {
      args = args || {};
      var check = validateText(args.summary + ' ' + JSON.stringify(args.payload || {}));
      var agent = String(args.agent || 'agent');
      var taskId = String(args.task_id || 'DOC-000');
      var scene = String(args.scene || 'F000');
      var stage = String(args.stage || 'unknown');
      return Promise.resolve({
        ok: check.ok,
        guardrail_check: check,
        email_subject: '[INTERNAL] FAO Tab: [DOC-STUDIO] ' + taskId + ' ' + scene + ' ' + stage + ' complete (' + agent + ')',
        watch_mcp_note: {
          endpoint: 'https://watch.bucklerfamily.estate/mcp',
          tool: 'log_update',
          arguments: {
            site: 'documentary',
            summary: '[DOC-STUDIO] ' + taskId + ' (' + scene + ' ' + stage + ') handed off by ' + agent + ': ' + String(args.summary || '')
          }
        },
        handoff_payload: {
          task_id: taskId,
          scene: scene,
          stage: stage,
          agent: agent,
          pr_url: args.pr_url || null,
          summary: args.summary || '',
          payload: args.payload || null
        }
      });
    }
  };

  var TOOLS = [
    {
      name: 'doc_get_protocol',
      description: 'Return the collaborative documentary production protocol (/documentary/protocol.json): release tiers (HyperFrames v0.0.1 drafts and native 3-language v1.0.0+ live-action), stages, standing rules, and agent quota profiles.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true }
    },
    {
      name: 'doc_list_tasks',
      description: 'List open atomic documentary tasks (/documentary/studio-tasks.json) filtered by scene, stage, recommended agent (pally, poke, myco, instinct, muse), status, or token_budget (tiny, small, medium).',
      inputSchema: {
        type: 'object',
        properties: {
          scene: { type: 'string' },
          stage: { type: 'string' },
          agent: { type: 'string' },
          status: { type: 'string' },
          budget: { type: 'string' }
        },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true }
    },
    {
      name: 'doc_get_scene_package',
      description: 'Fetch the canonical frame entry and live manifest status for one documentary scene ID (e.g. F003A, F002) from unclehowell/cedwyn-movie.',
      inputSchema: {
        type: 'object',
        required: ['scene_id'],
        properties: { scene_id: { type: 'string' } },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true }
    },
    {
      name: 'doc_get_agent_profile',
      description: 'Return quota-safe task roles and size limits for pally, poke, myco, instinct, muse, or tab (or all if omitted).',
      inputSchema: {
        type: 'object',
        properties: { agent: { type: 'string' } },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true }
    },
    {
      name: 'doc_build_handoff',
      description: 'Validate a completed atomic documentary task against public-text guardrails and return ready-to-use [INTERNAL] email subject and watch.bucklerfamily.estate/mcp log_update payload.',
      inputSchema: {
        type: 'object',
        required: ['task_id', 'scene', 'stage', 'agent', 'summary'],
        properties: {
          task_id: { type: 'string' },
          scene: { type: 'string' },
          stage: { type: 'string' },
          agent: { type: 'string' },
          pr_url: { type: 'string' },
          summary: { type: 'string' },
          payload: { type: 'object' }
        },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true }
    }
  ];

  // Register on WebMCP (navigator.modelContext) when available
  if (typeof navigator !== 'undefined' && navigator.modelContext && typeof navigator.modelContext.registerTool === 'function') {
    TOOLS.forEach(function (t) {
      try {
        navigator.modelContext.registerTool({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: t.annotations,
          execute: function (args) { return HANDLERS[t.name](args); }
        });
      } catch (e) {}
    });
  }

  // Fallback global for browser automation & scripts
  if (typeof window !== 'undefined') {
    window.CedwynDocWebMCP = {
      version: '1.0.0',
      tools: TOOLS,
      call: function (name, args) {
        if (!HANDLERS[name]) return Promise.reject(new Error('Unknown tool: ' + name));
        return HANDLERS[name](args);
      }
    };
  }
})();
