Feature: Branded not-found page
  As a visitor following a broken link
  I want a clear way back to QuietWaiter
  So that I can continue using the app

  @desktop
  Scenario: Open a missing nested route on the project site
    Given GitHub Pages serves the not-found page for a missing nested route
    Then the branded not-found page is displayed
    When I follow the not-found page's back link
    Then I return to the QuietWaiter project home

  @mobile
  Scenario: Open a missing nested route on a mobile device
    Given GitHub Pages serves the not-found page for a missing nested route
    Then the branded not-found page is displayed
    When I follow the not-found page's back link
    Then I return to the QuietWaiter project home

  @desktop
  Scenario: Cache the not-found page in the app shell
    Given the QuietWaiter app is open
    And the service worker is ready
    When the browser is offline
    Then the not-found page is available from the app shell
