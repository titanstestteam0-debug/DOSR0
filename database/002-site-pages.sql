USE dosr;

CREATE TABLE IF NOT EXISTS site_pages (
  slug          VARCHAR(40)  NOT NULL,
  title         VARCHAR(150) NOT NULL,
  body          MEDIUMTEXT   NOT NULL,
  display_order INT          NOT NULL DEFAULT 0,
  updated_by    BIGINT UNSIGNED NULL,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (slug),
  CONSTRAINT fk_site_pages_user FOREIGN KEY (updated_by) REFERENCES personnel (id) ON DELETE SET NULL
);

INSERT IGNORE INTO site_pages (slug, title, body, display_order) VALUES
('prologue', 'Prologue', 'The prologue goes here. Directors can write it in the panel under Content, Site pages.', 1),
('rules', 'Rules', '## OOC conduct\nThe OOC conduct rules go here.\n\n## Canon lock\n- Only one primary containment method is canon.\n- No excessive species creation.\n- No mythical or supernatural elements.\n- No overpowered technology.\n- No premature releases of content.', 2),
('join', 'How to join', '## Recruitment tracks\n- Credentialed: description coming.\n- Forged: description coming.\n- Sought: description coming.\n- Reassigned: description coming.\n\n## How to apply\n1. Read the lore and the rules.\n2. Pick a recruitment track.\n3. Write your character with the OC template.\n4. Send your application to staff.\n5. If you are accepted, an admin creates your personnel code and password.', 3),
('oc-template', 'OC template', '## OC bio template\n- Name\n- Division\n- Rank\n- Appearance\n- Personality\n- Backstory', 4),
('faq', 'FAQ', '## Can I make my own account?\nNo. Accounts are created by admins after an application is accepted.\n\n## What does a code like DOSR-ER-SR-001 mean?\nDivision, rank, then a running number. The code changes when your rank changes.\n\n## More questions\nMore answers are coming.', 5),
('staff', 'Staff and contact', '## Staff and contact\nContact details go here.', 6),
('updates', 'Updates log', '## 2026-12-05\n- Website launched.', 7);
