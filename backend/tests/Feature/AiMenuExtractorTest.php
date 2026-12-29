<?php

namespace Tests\Feature;

use App\Services\AiMenuExtractor;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Tests\TestCase;

class AiMenuExtractorTest extends TestCase
{
    private string $imagePath;

    protected function setUp(): void
    {
        parent::setUp();
        $this->imagePath = tempnam(sys_get_temp_dir(), 'qurve-menu-');
        file_put_contents($this->imagePath, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg=='));
    }

    protected function tearDown(): void
    {
        @unlink($this->imagePath);
        parent::tearDown();
    }

    private function providerReply(array $categories): array
    {
        return ['candidates' => [[
            'content' => ['parts' => [['text' => json_encode(['categories' => $categories])]]],
        ]]];
    }

    public function test_extraction_returns_reviewable_draft_and_never_puts_key_in_url(): void
    {
        config()->set('services.gemini.key', 'test-only-key');
        config()->set('services.gemini.model', 'gemini-2.5-flash');
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response($this->providerReply([
            ['name' => 'Lunch', 'items' => [
                ['name' => 'Soup', 'description' => 'With herbs', 'price' => 12.5],
                ['name' => 'Unreadable special', 'description' => '', 'price' => null],
            ]],
        ]), 200)]);

        $result = app(AiMenuExtractor::class)->extractFromImage($this->imagePath);

        $this->assertSame(12.5, $result['categories'][0]['items'][0]['price']);
        $this->assertNull($result['categories'][0]['items'][1]['price']);
        $this->assertCount(1, $result['warnings']);
        Http::assertSent(fn ($request) =>
            $request->hasHeader('x-goog-api-key', 'test-only-key')
            && !str_contains($request->url(), 'test-only-key')
            && str_contains($request->url(), 'gemini-2.5-flash:generateContent')
        );
    }

    public function test_invalid_provider_menu_is_rejected(): void
    {
        config()->set('services.gemini.key', 'test-only-key');
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response($this->providerReply([
            ['name' => 'Lunch', 'items' => [['name' => 'Soup', 'price' => -50]]],
        ]), 200)]);

        $this->expectException(RuntimeException::class);
        app(AiMenuExtractor::class)->extractFromImage($this->imagePath);
    }

    public function test_provider_failure_returns_safe_unavailable_message(): void
    {
        config()->set('services.gemini.key', 'test-only-key');
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['error' => 'provider detail'], 429)]);

        try {
            app(AiMenuExtractor::class)->extractFromImage($this->imagePath);
            $this->fail('Expected the provider failure to be rejected.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Menu extraction is temporarily unavailable.', $exception->getMessage());
        }
    }

    public function test_missing_key_never_calls_provider(): void
    {
        config()->set('services.gemini.key', null);
        Http::fake();

        $this->expectExceptionMessage('Menu extraction is not configured.');
        try {
            app(AiMenuExtractor::class)->extractFromImage($this->imagePath);
        } finally {
            Http::assertNothingSent();
        }
    }
}
