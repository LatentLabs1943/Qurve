<?php

namespace Tests\Feature;

use Tests\TestCase;

class ApiAuthenticationResponseTest extends TestCase
{
    public function test_private_api_returns_json_unauthorized_without_an_accept_header(): void
    {
        $this->get('/api/menu')
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Unauthenticated.');
    }
}
