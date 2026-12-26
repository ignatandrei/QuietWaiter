Feature: Install-ready app icons
  As a person installing QuietWaiter
  I want browser-compatible app icons
  So that the app has a reliable install experience

  @desktop
  Scenario: Provide PNG, maskable, and Apple touch icons
    Given the QuietWaiter app is open
    Then the manifest has Chromium install PNG icons
    And the maskable install icon is present
    And the page has Apple Safari-compatible icon metadata
