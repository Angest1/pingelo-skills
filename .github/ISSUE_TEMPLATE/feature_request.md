name: Feature Request
description: Suggest an enhancement or new feature for pingelo-skills
title: "[FEATURE]: "
labels: ["enhancement"]
body:
  - type: markdown
    attributes:
      value: |
        Have an idea to improve the SDD methodology, AGENTS.md guidelines, or documentation?
  - type: textarea
    id: problem_statement
    attributes:
      label: Problem Statement / Motivation
      description: What challenge or limitation does this enhancement address?
    validations:
      required: true
  - type: textarea
    id: proposed_solution
    attributes:
      label: Proposed Solution
      description: Describe the changes or additions you would like to see.
    validations:
      required: true
  - type: textarea
    id: alternatives
    attributes:
      label: Alternatives Considered
      description: Any alternative solutions or workarounds you considered.
