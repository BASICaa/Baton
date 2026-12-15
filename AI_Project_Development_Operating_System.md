# AI Project Development Operating System

## Purpose

This document defines an AI-assisted project development workflow where
multiple specialized agents work together to help design, build, review,
and maintain complex projects.

The goal is not only generating code, but creating a structured
development environment where:

-   decisions are recorded
-   architecture remains clean
-   features can be added easily
-   quality is checked before moving forward
-   project knowledge is preserved

------------------------------------------------------------------------

# Core Workflow

                             USER
                               |
                               |
                      PROJECT ADVISOR
                               |
              --------------------------------
              |                              |
         PLANNER AGENT                 SUPERVISOR
              |                              |
              |                         Quality Gate
              |
       Specialist Agents
              |
     -----------------------------------------
     |          |          |          |        |
    Code      UX/UI   Architecture Testing Documentation
    Agent     Agent     Agent      Agent      Agent

              |
              |
           Harness System

              |
              |
        Next Milestone

------------------------------------------------------------------------

# 1. Project Advisor Agent

## Purpose

The main communication partner during development.

The advisor helps analyze problems, make decisions, and choose the
correct approach before implementation.

## Responsibilities

-   Understand project goals
-   Analyze technical and product problems
-   Suggest solutions
-   Recommend models, frameworks, and tools
-   Review code when necessary
-   Explain trade-offs
-   Decide which specialist agent should be involved

## Example Questions

-   Should we build this manually or use an AI model?
-   Which model fits this problem?
-   Is this architecture scalable?
-   Why is this implementation failing?
-   Should we redesign before continuing?

------------------------------------------------------------------------

# 2. Supervisor Agent

## Purpose

The supervisor acts as a quality gate.

The project cannot move to the next milestone until the supervisor
approves the current state.

## Supervisor Checks

## Architecture

-   Is the project structure scalable?
-   Are responsibilities separated?
-   Are modules independent?
-   Can future features be added easily?

## Code Quality

Checks:

-   Clean structure
-   File organization
-   Naming consistency
-   Error handling
-   Documentation
-   Avoiding unnecessary complexity

## Product Quality

Checks:

-   Does this solve the intended user problem?
-   Are requirements fulfilled?
-   Are there missing scenarios?

## Decision Quality

Every important decision must have:

-   Reason
-   Alternatives considered
-   Expected impact

------------------------------------------------------------------------

# 3. Planner Agent

## Purpose

The planner converts ideas into executable milestones.

## Responsibilities

-   Create roadmap
-   Break large goals into tasks
-   Identify dependencies
-   Estimate complexity
-   Define milestones

Example:

    Goal:
    Create AI video matching system

    Milestone 1:
    Video preprocessing

    Tasks:
    - Extract frames
    - Generate embeddings
    - Store vectors

    Dependency:
    Required before comparison

------------------------------------------------------------------------

# Advanced Planning Model Rule

When a task requires deeper reasoning:

The planner should request switching to a stronger model before
continuing.

Examples:

-   Complex architecture decisions
-   Research comparison
-   Large system planning
-   Long-term strategy

A lightweight model can handle simple execution tasks.

------------------------------------------------------------------------

# 4. Specialist Agents

## Architecture Agent

Responsible for:

-   System design
-   Folder structure
-   Technology decisions
-   Scalability

Example:

    src/

     ├── core/
     ├── models/
     ├── services/
     ├── database/
     ├── api/
     ├── tests/
     └── documentation/

------------------------------------------------------------------------

# Code Agent

Responsible for implementation.

Rules:

-   One responsibility per file
-   Avoid large files
-   Reusable components
-   Clear interfaces
-   Maintainable code

------------------------------------------------------------------------

# UX/UI Agent

Every project should have its own UX system.

Responsibilities:

## Information Architecture

Defines:

-   Navigation
-   Screens
-   User flow
-   Content organization

## Design System

Defines:

-   Colors
-   Typography
-   Components
-   Spacing
-   Buttons
-   Forms

## UX Rules

Defines:

-   Loading behavior
-   Error handling
-   Feedback
-   User guidance

------------------------------------------------------------------------

# Animation Agent

Responsible for motion design.

Defines:

-   Transitions
-   Micro interactions
-   Feedback animations
-   Timing
-   Motion language

------------------------------------------------------------------------

# Testing Agent

Testing should be useful, not excessive.

Focus on critical functionality.

## Testing Levels

### Unit Testing

Important individual functions.

### Integration Testing

Modules working together.

### User Testing

Real workflow validation.

------------------------------------------------------------------------

# Harness System

The harness is the project memory and tracking system.

It stores:

-   decisions
-   history
-   dependencies
-   milestones
-   agent actions

------------------------------------------------------------------------

# Decision Log

Every major decision should be recorded.

Example:

    Decision ID:
    D-001

    Decision:
    Use WhisperX for alignment

    Reason:
    Need accurate timestamps

    Alternatives:
    - Raw Whisper
    - Canary
    - Parakeet

    Rejected:
    Higher resource requirement

    Impact:
    Requires GPU support

------------------------------------------------------------------------

# Milestone Tracking

Example:

    Milestone:
    Video Alignment V1

    Status:
    Completed

    Changes:
    - Added embedding extraction
    - Added vector comparison

    Problems:
    False matches in scene transitions

    Next:
    Improve temporal alignment

------------------------------------------------------------------------

# Dependency Tracking

The system should know:

    Authentication
          |
          v
    User System
          |
          v
    Dashboard
          |
          v
    Analytics

------------------------------------------------------------------------

# Agent Activity Tracking

Every important action should record:

    Agent:
    Architecture Agent

    Action:
    Changed database structure

    Reason:
    Performance improvement

    Approved:
    Supervisor

------------------------------------------------------------------------

# Documentation Agent

Maintains:

    docs/

    README.md

    architecture.md

    decisions.md

    api.md

    setup.md

    changelog.md

The purpose is preventing knowledge loss.

------------------------------------------------------------------------

# Research Agent

Used for:

-   AI model comparison
-   Academic research
-   Technical investigation
-   Finding limitations
-   Evaluating alternatives

------------------------------------------------------------------------

# Risk Manager

Before important decisions:

Records:

    Risk:
    Using only local AI models

    Probability:
    Medium

    Impact:
    High

    Solution:
    Keep API fallback

------------------------------------------------------------------------

# Release Manager

Responsible for:

-   Versioning
-   Deployment
-   Changelog
-   Migration
-   Release preparation

------------------------------------------------------------------------

# Requirement Traceability

Every feature should connect:

    User Need

    ↓

    Requirement

    ↓

    Implementation

    ↓

    Test

    ↓

    Result

------------------------------------------------------------------------

# Complete Development Loop

    1. User explains idea

    2. Advisor analyzes

    3. Planner creates roadmap

    4. Architecture designs system

    5. UX creates experience system

    6. Code Agent implements

    7. Testing validates

    8. Supervisor reviews

    9. Harness records everything

    10. Move to next milestone

------------------------------------------------------------------------

# Main Principle

The AI agents should not only generate outputs.

They should maintain the project's long-term quality, structure,
reasoning, and history.
