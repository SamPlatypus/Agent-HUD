/* Sample fleet. Swap it for your own feed: same shape, one entry per agent.

   agent.run    seconds this run has been going (the clock counts on from here)
   agent.beat   seconds between heartbeats, 2 to 60
   agent.rate   thousands of tokens per minute, oldest first
   task.state   live | wait | fail | pause | stop | done
   task.blocks  true when the agent can't move until this task does
   task.from/of progress so far and the total; every = seconds per step */

const FLEET = [
  {
    id: 'research', name: 'Research', role: 'Market research',
    run: 2467, beat: 6, spend: 4.13, cap: 9, tokens: '812k', calls: 146, context: 61,
    rate: [6.1, 7.4, 5.2, 8.8, 9.6, 7.1, 4.3, 5.9, 10.2, 12.4, 11.1, 8.7, 6.6, 9.3, 12.9, 13.8, 11.7, 9.9, 7.8, 10.6, 13.1, 15.2, 12.7, 14.2],
    tasks: [
      { title: 'Buy 3 pricing datasets', tool: 'purchase.create', state: 'wait', beat: 7,
        rows: [['charge', '$147.00, ops card'], ['license', 'internal use, 1 year'], ['undo', '10 s, then final']],
        from: 0, of: 3, unit: 'bought', every: 5 },
      { title: 'Read competitor pricing pages', tool: 'browser.read', state: 'live', beat: 9,
        from: 24, of: 38, unit: 'pages', every: 40 },
      { title: 'Outline the findings memo', tool: 'docs.write', state: 'done', beat: 8,
        from: 6, of: 6, unit: 'sections', every: 20 },
    ],
  },
  {
    id: 'outreach', name: 'Outreach', role: 'Partner follow-ups',
    run: 4364, beat: 8, spend: 7.80, cap: 9, tokens: '1.4M', calls: 233, context: 78,
    rate: [8.2, 9.9, 12.6, 14.1, 13.3, 15.8, 16.4, 14.9, 12.2, 13.7, 16.9, 17.5, 15.1, 14.4, 12.8, 10.7, 11.9, 9.2, 6.4, 3.1, 2.2, 1.9, 2.4, 2.1],
    tasks: [
      { title: 'Send 18 partner check-ins', tool: 'email.send', state: 'wait', blocks: true, beat: 6,
        rows: [['to', '18 partners, 3 new'], ['template', 'partner-check-in'], ['undo', '10 s, then final']],
        from: 0, of: 18, unit: 'sent', every: 2 },
      { title: 'Enrich new contacts', tool: 'crm.lookup', state: 'live', beat: 11,
        from: 131, of: 212, unit: 'contacts', every: 9 },
      { title: 'Sync replies to the CRM', tool: 'crm.write', state: 'pause', beat: 7,
        rows: [['paused', 'by you, 08:52']],
        from: 64, of: 90, unit: 'replies', every: 6 },
    ],
  },
  {
    id: 'support', name: 'Support', role: 'First-line replies',
    run: 1893, beat: 7, spend: 3.05, cap: 6, tokens: '396k', calls: 88, context: 34,
    rate: [4.4, 5.1, 6.3, 5.8, 7.2, 8.1, 7.7, 6.9, 8.4, 9.1, 8.8, 7.4, 6.2, 7.9, 9.4, 8.6, 9.8, 10.1, 9.3, 6.7, 0.4, 0, 0, 0],
    tasks: [
      { title: 'Fetch open tickets', tool: 'helpdesk.list', state: 'fail', blocks: true, beat: 6,
        rows: [['error', '429, rate limited'], ['tried', '3 of 3 times'], ['last good', '08:58']],
        from: 40, of: 260, unit: 'tickets', every: 3 },
      { title: 'Refund 4 duplicate orders', tool: 'payments.refund', state: 'wait', beat: 8,
        rows: [['total', '$152.00'], ['orders', '4417, 4420, 4431, 4432'], ['undo', '10 s, then final']],
        from: 0, of: 4, unit: 'refunded', every: 4 },
      { title: 'Draft first replies', tool: 'helpdesk.draft', state: 'pause', beat: 9,
        rows: [['waits for', 'open tickets']],
        from: 0, of: 26, unit: 'drafts', every: 8 },
    ],
  },
  {
    id: 'reports', name: 'Reports', role: 'Weekly client reports',
    run: 1102, beat: 5, spend: 5.61, cap: 12, tokens: '655k', calls: 117, context: 52,
    rate: [1.2, 2.6, 3.9, 3.1, 4.7, 6.2, 7.8, 7.1, 8.9, 10.4, 9.7, 11.6, 12.1, 10.9, 9.5, 11.3, 12.8, 14.6, 13.2, 12.4, 11.8, 13.9, 12.6, 11.8],
    tasks: [
      { title: 'Render client reports', tool: 'pdf.render', state: 'live', beat: 7,
        from: 9, of: 14, unit: 'reports', every: 30 },
      { title: 'Pull ad spend by client', tool: 'ads.query', state: 'live', beat: 14,
        from: 22, of: 31, unit: 'accounts', every: 14 },
      { title: 'Share 5 drafts with clients', tool: 'drive.share', state: 'wait', beat: 6,
        rows: [['to', '5 client folders'], ['access', 'view only'], ['undo', '10 s, then final']],
        from: 0, of: 5, unit: 'shared', every: 4 },
    ],
  },
];
