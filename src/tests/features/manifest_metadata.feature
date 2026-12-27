Feature: Web app manifest metadata
  As a person installing QuietWaiter
  I want complete app metadata
  So that browsers can identify and present the app correctly

  @desktop
  Scenario: The manifest declares install metadata and available PNG icons
    Given the QuietWaiter app is open
    Then the browser can read the app manifest metadata and icons
