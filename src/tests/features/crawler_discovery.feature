Feature: Crawler discovery
  As a search crawler
  I want to discover the site's pages
  So that I can index QuietWaiter

  Scenario: Read the robots file and sitemap from the local site
    Given the local site is available
    When I request the crawler discovery files
    Then robots.txt points to the sitemap
    And the sitemap lists the main and About pages
