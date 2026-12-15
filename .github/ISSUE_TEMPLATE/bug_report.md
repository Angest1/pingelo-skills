name: Bug Report
description: Report an issue or error in a skill, template, or documentation
title: "[BUG]: "
labels: ["bug"]
body:
  - type: markdown
    attributes:
      value: |
        Thank you for reporting an issue in pingelo-skills!
  - type: input
    id: affected_component
    attributes:
      label: Affected Component
      description: Which skill, template, or doc is affected? (e.g., `.agents/skills/security-review`, `templates/specification.md`)
      placeholder: ".agents/skills/security-review"
    validations:
      required: true
  - type: textarea
    id: description
    attributes:
      label: Description of the Problem
      description: Explain what is incorrect, inconsistent, or broken.
    validations:
      required: true
  - type: textarea
    id: expected_behavior
    attributes:
      label: Expected Behavior
      description: How should the skill or template guide the agent or developer instead?
    validations:
      required: true
  - type: textarea
    id: context
    attributes:
      label: Additional Context
      description: Add any relevant environment details, agent model used, or language/stack context.
