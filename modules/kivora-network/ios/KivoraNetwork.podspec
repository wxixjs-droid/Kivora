Pod::Spec.new do |s|
  s.name = 'KivoraNetwork'
  s.version = '1.0.0'
  s.summary = 'Kivora bounded TCP latency probes'
  s.description = 'Independent, bounded TCP probes using Network.framework'
  s.license = { :type => 'MIT' }
  s.author = 'Kivora'
  s.homepage = 'https://expo.dev'
  s.source = { :path => '.' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Network', 'NetworkExtension', 'UIKit'
  s.source_files = '**/*.swift'
end
