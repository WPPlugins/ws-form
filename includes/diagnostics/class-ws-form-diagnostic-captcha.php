<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_Diagnostic_Captcha {

		public static function register($checks, $form, $check_id, $refresh, $context) {

			if(!is_array($checks)) { $checks = array(); }

			$checks[] = array(

				'id' => 'captcha',
				'group' => 'spam',
				'group_label' => __('Spam Protection', 'ws-form'),
				'label' => __('Captcha', 'ws-form'),
				'callback' => array(__CLASS__, 'run'),
			);

			return $checks;
		}

		public static function types() {

			return array(

				'recaptcha' => 'reCAPTCHA',
				'hcaptcha' => 'hCaptcha',
				'turnstile' => 'Turnstile',
				'captchafox' => 'CaptchaFox',
			);
		}

		public static function run($form, $check, $refresh, $context) {

			$types = self::types();
			$fields = WS_Form_Common::get_fields_from_form($form, true);
			$found = array();
			$captcha_fields = array();
			$missing_site = false;
			$missing_secret = false;

			if(is_array($fields)) {

				foreach($fields as $field) {

					if(!is_object($field) || empty($field->type) || !isset($types[$field->type])) { continue; }

					$found[$field->type] = true;
					$provider = $types[$field->type];
					$field_id = isset($field->id) ? absint($field->id) : 0;
					$field_label = (isset($field->label) && (trim((string) $field->label) !== '')) ? trim((string) $field->label) : '';
					$display = (($field_label !== '') && (strcasecmp($field_label, $provider) !== 0)) ? ($provider . ' - ' . $field_label) : $provider;

					if($field_id > 0) {

						/* translators: %1$s: field label, %2$u: field ID */
						$display = sprintf(__('%1$s (ID: %2$u)', 'ws-form'), $display, $field_id);
					}

					$captcha_fields[] = $display;

					$site_key = $field->type . '_site_key';
					$field_site = WS_Form_Common::get_object_meta_value($field, $site_key, '');
					$global_site = WS_Form_Common::option_get($site_key, '');

					if(($field_site === '') && (($global_site === '') || ($global_site === false))) {

						$missing_site = true;
					}

					$secret_key = $field->type . '_secret_key';
					$field_secret = WS_Form_Common::get_object_meta_value($field, $secret_key, '');
					$global_secret = WS_Form_Common::option_get($secret_key, '');

					if(($field_secret === '') && (($global_secret === '') || ($global_secret === false))) {

						$missing_secret = true;
					}
				}
			}

			if(count($found) === 0) {

				$fixes = array();

				foreach($types as $type => $label) {

					$site_key = WS_Form_Common::option_get($type . '_site_key', '');

					if(($site_key === '') || ($site_key === false)) { continue; }

					$fixes[] = array(

						'type' => 'add_field',
						'field_type' => $type,
						/* translators: %s: Captcha provider name */
						'label' => sprintf(__('Add %s', 'ws-form'), $label),
					);
				}

				if(count($fixes) === 0) {

					$fixes[] = array(

						'type' => 'url',
						'url' => WS_Form_Common::get_admin_url('ws-form-settings', false, 'tab=spam_protection&section=recaptcha'),
						'label' => __('Settings', 'ws-form'),
					);
				}

				return array(

					'status' => 'recommended',
					'message' => __('No captcha field was found.', 'ws-form'),
					'fixes' => $fixes,
				);
			}

			$details = array(

				array(

					'label' => (count($captcha_fields) === 1) ? __('Field', 'ws-form') : __('Fields', 'ws-form'),
					'value' => implode(', ', $captcha_fields),
				),
				array(

					'label' => __('Site Key', 'ws-form'),
					'value' => $missing_site ? __('Not set', 'ws-form') : __('Configured', 'ws-form'),
				),
				array(

					'label' => __('Secret Key', 'ws-form'),
					'value' => $missing_secret ? __('Not set', 'ws-form') : __('Configured', 'ws-form'),
				),
			);

			if($missing_site || $missing_secret) {

				return array(

					'status' => 'error',
					'message' => $missing_site ? __('A captcha field is missing a site key.', 'ws-form') : __('A captcha field is missing a secret key.', 'ws-form'),
					'details' => $details,
					'fix' => array(

						'type' => 'url',
						'url' => WS_Form_Common::get_admin_url('ws-form-settings', false, 'tab=spam_protection&section=recaptcha'),
						'label' => __('Settings', 'ws-form'),
					),
				);
			}

			return array(

				'status' => 'pass',
				'message' => __('A captcha field is configured.', 'ws-form'),
				'details' => $details,
			);
		}
	}

	add_filter('wsf_form_diagnostics', array('WS_Form_Diagnostic_Captcha', 'register'), 10, 5);
