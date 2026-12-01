<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	use WordPress\AiClient\AiClient;
	use WordPress\AiClient\Providers\Models\DTO\ModelRequirements;
	use WordPress\AiClient\Providers\Models\Enums\CapabilityEnum;

	class WS_Form_Action_WP_AI_Client extends WS_Form_Action {

		public $id = 'wp_ai_client';
		public $pro_required = false;
		public $label;
		public $label_action;
		public $events;
		public $multiple = true;
		public $configured = true;
		public $priority = 150;
		public $can_repost = false;
		public $form_add = false;
		public $woocommerce_bypass = true;

		// Config
		public $type;

		public $input = '';
		public $input_type;
		public $input_field;
		public $input_mask;

		public $output = '';
		public $output_field;
		public $output_mask;
		public $output_mask_use;

		// Config - Text generation
		public $output_append;
		public $output_trim;
		public $output_wpautop;
		public $temperature;
		public $models_text;

		// Config - Image generation
		public $image_count;
		public $models_image;

		// Config - Speech generation
		public $models_speech;

		public $timeout;

		// Token usage
		public $prompt_tokens = '';
		public $completion_tokens = '';
		public $total_tokens = '';

		public function __construct() {

			// Events
			$this->events = array();

			// Register config filters
			add_filter('wsf_config_meta_keys', array($this, 'config_meta_keys'), 10, 2);
			add_filter('wsf_config_parse_variables', array( $this, 'config_parse_variables' ), 10, 1);

			// Register init action
//			add_action('init', array($this, 'init'));
//		}

//		public function init() {

			// Set label
			/* translators: AI is the abbreviation for "Artificial Intelligence" */
			$this->label = __('AI', 'ws-form');

			// Set label for actions pull down
			/* translators: AI is the abbreviation for "Artificial Intelligence" */
			$this->label_action = __('Make AI Request', 'ws-form');

			// Register action
			parent::register($this);
		}

		// Parse variables
		public function config_parse_variables($parse_variables) {

			$parse_variables['ai'] = array(

				/* translators: AI is the abbreviation for "Artificial Intelligence" */
				'label' => __('AI', 'ws-form'),

				'variables'	=> array(

					'wp_ai_client_type' =>	array('label' => __('Type', 'ws-form'), 'value' => $this->type, 'description' => __('Returns the generation type.', 'ws-form')),
					'wp_ai_client_input' =>	array('label' => __('Input', 'ws-form'), 'value' => $this->input, 'description' => __('Returns the input.', 'ws-form')),
					'wp_ai_client_output' =>	array('label' => __('Output', 'ws-form'), 'value' => $this->output, 'description' => __('Returns the output.', 'ws-form')),
					'wp_ai_client_prompt_tokens' =>	array('label' => __('Prompt Tokens', 'ws-form'), 'value' => $this->prompt_tokens, 'description' => __('Returns the prompt token count.', 'ws-form')),
					'wp_ai_client_completion_tokens' =>	array('label' => __('Completion Tokens', 'ws-form'), 'value' => $this->completion_tokens, 'description' => __('Returns the completion token count.', 'ws-form')),
					'wp_ai_client_total_tokens' =>	array('label' => __('Total Tokens', 'ws-form'), 'value' => $this->total_tokens, 'description' => __('Returns the total token count.', 'ws-form'))
				)
			);

			return $parse_variables;
		}

		public function post($form, &$submit, $config) {

			// Check action is configured properly
			if(!self::check_configured()) { return false; }

			// Load config
			self::load_config($config);

			// Get input
			switch($this->input_type) {

				case 'mask' :

					$this->input = WS_Form_Common::parse_variables_process($this->input_mask, $form, $submit, 'text/plain');
					break;

				default :

					$this->input = trim(parent::get_submit_value($submit, WS_FORM_FIELD_PREFIX . $this->input_field, ''));
			}

			// Filter input
			// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- All hooks prefixed with wsf_
			$this->input = apply_filters('wsf_action_' . $this->id . '_input', $this->input, $this->type, $form, $submit, $config);

			// Timeout
			if($this->timeout > 0) {

				add_filter('wp_ai_client_default_request_timeout', array($this, 'wp_ai_client_default_request_timeout'), 10, 1);
			}

			// Set up prompt
			// Use of wp_ai_client_prompt() (requires WordPress 7.0+) is already gated: this action only runs when wp_ai_client_enabled() confirms the function exists.
			// We must call it via call_user_func() because Plugin Check provides no way to ignore its WordPress version compatibility errors inline.
			$prompt = call_user_func('wp_ai_client_prompt', $this->input);

			// Process by type
			switch($this->type) {

				case 'text' :

					// Generate JSON
					try {

						// Set model preferences
						self::set_model_preferences($prompt, $this->models_text, 'text');

						// Set temperature
						// Only sent when a value has been entered. Some models (such as certain reasoning models) do not support the temperature parameter
						if($this->temperature !== '') {

							$prompt->using_temperature($this->temperature);
						}

						// Check prompt supports text generation
						if($prompt->is_supported_for_text_generation()) {

							// Generate result
							$result = $prompt->generate_text_result();

							// Check for error
							if(is_wp_error($result)) {

								self::error($result->get_error_message());

								return true;
							}

							// Get texts
							$texts = $result->toTexts();

							// Process texts
							foreach($texts as $text) {

								$this->output = wp_kses_post($text);
							}

							// Process result
							self::process_result($result);

						} else {

							self::error(__('To generate text with AI, you’ll need to connect an AI provider that supports text generation first. Set up your connectors in Settings > Connectors.', 'ws-form'));

							return true;
						}

					} catch(Exception $e) {

						self::error($e->getMessage());

						return true;
					}

					// Filter output
					// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- All hooks prefixed with wsf_
					$this->output = apply_filters('wsf_action_' . $this->id . '_output', $this->output, $this->type, $form, $submit, $config);

					// Post handler
					self::post_handler_text($form, $submit);

					// Success
					parent::success(__('Successfully processed AI generate text request.', 'ws-form'), array(

						array(

							'action' => 'field_value',
							'field_id' => absint($this->output_field),
							'value' => $this->output,
							'append' => $this->output_append
						)
					));

					return true;

				case 'image' :
				case 'speech' :

					try {

						switch($this->type) {

							case 'image' :

								// Set model preferences
								self::set_model_preferences($prompt, $this->models_image, 'image');

								// Only set candidate count when requesting more than one image
								if($this->image_count > 1) {

									$prompt->using_candidate_count($this->image_count);
								}

								// Check prompt supports image generation
								if($prompt->is_supported_for_image_generation()) {

									// Generate result
									$result = $prompt->generate_image_result();

									// Check for error
									if(is_wp_error($result)) {

										self::error($result->get_error_message());

										return true;
									}

								} else {

									self::error(__('To generate images with AI, you’ll need to connect an AI provider that supports image generation first. Set up your connectors in Settings > Connectors.', 'ws-form'));

									return true;
								}

								break;

							case 'speech' :

								// Set model preferences
								self::set_model_preferences($prompt, $this->models_speech, 'speech');

								// Check prompt supports speech generation
								if($prompt->is_supported_for_speech_generation()) {

									// Generate result
									$result = $prompt->generate_speech_result();

									// Check for error
									if(is_wp_error($result)) {

										self::error($result->get_error_message());

										return true;
									}

								} else {

									self::error(__('To generate speech with AI, you’ll need to connect an AI provider that supports speech generation first. Set up your connectors in Settings > Connectors.', 'ws-form'));

									return true;
								}

								break;
						}

					} catch(Exception $e) {

						self::error($e->getMessage());

						return true;
					}

					// API Field
					$ws_form_api_field = new WS_Form_API_Field();

					// Get form ID
					$form_id = $form->id;

					// Get field ID
					$field_id = absint($this->output_field);

					// Get field
					$field = $ws_form_api_field->api_field_get($form_id, $field_id);

					// Get field type
					$field_type = $field->type;

					// Process return by field type
					switch($field_type) {


						default :

							// Get files
							$files = $result->toFiles();

							// Process files
							$file_index = 0;
							foreach($files as $files) {

								// Get output
								$this->output = $file->getUrl();

								// Filter output
								// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- All hooks prefixed with wsf_
								$this->output = apply_filters('wsf_action_' . $this->id . '_output', $this->output, $this->type, $form, $submit, $config);
							}

							// Process text return
							self::post_handler_text($form, $submit);

							// Success
							parent::success(

								sprintf(

									/* translators: %s: AI type */
									__('Successfully processed AI generate %s request.', 'ws-form'),
									$this->input_type

								),

								array(

									array(

										'action' => 'field_value',
										'field_id' => absint($this->output_field),
										'value' => $this->output,
										'append' => $this->output_append
									)
								)
							);
					}

					return true;
			}
		}

		// Process result
		public function process_result($result) {

			// Get token usage
			$token_usage = $result->getTokenUsage();

			// Get prompt tokens
			$this->prompt_tokens = $token_usage->getPromptTokens();

			// Show prompt tokens in debug console
			parent::success(

				sprintf(

					/* translators: %u: Prompt tokens */
					__('Prompt tokens: %u', 'ws-form'),
					$this->prompt_tokens
				)
			);

			// Get completion tokens
			$this->completion_tokens = $token_usage->getCompletionTokens();

			// Show competion tokens in debug console
			parent::success(

				sprintf(

					/* translators: %u: Completion tokens */
					__('Completion tokens: %u', 'ws-form'),
					$this->completion_tokens
				)
			);

			// Get total tokens
			$this->total_tokens = $token_usage->getTotalTokens();

			// Show total tokens in debug console
			parent::success(

				sprintf(

					/* translators: %u: Total tokens */
					__('Total tokens: %u', 'ws-form'),
					$this->total_tokens
				)
			);
		}

		// Set model preferences
		public function set_model_preferences(&$prompt, $provider_models, $meta_key_suffix) {

			if(count($provider_models) == 0) { return; }

			$model_preferences = array();

			foreach($provider_models as $provider_model_row) {

				$meta_key = 'action_' . $this->id . '_model_' . $meta_key_suffix;

				if(!isset($provider_model_row[$meta_key])) { continue; }

				$provider_model = $provider_model_row[$meta_key];
				if(empty($provider_model)) { continue; }

				$provider_model_array = explode(',', $provider_model);
				if(count($provider_model_array) != 2) { continue; }

				$model_preferences[] = $provider_model_array;

				// Show model preference in debug console
				parent::success(

					sprintf(

						/* translators: %u: Provider and model */
						__('Set model preference: %s', 'ws-form'),
						esc_html(implode(': ', $provider_model_array))
					)
				);
			}

			if(count($model_preferences) > 0) {

				$prompt->usingModelPreference(...$model_preferences);
			}
		}

		// Timeout
		public function wp_ai_client_default_request_timeout($timeout) {

			// Show timeout in debug console
			parent::success(

				sprintf(

					/* translators: %u: Timeout in seconds */
					__('Set timeout: %u', 'ws-form'),
					$this->timeout
				)
			);

			return $this->timeout;
		}

		// Post handler - Text
		public function post_handler_text($form, $submit) {

			// Trim?
			if($this->output_trim) { $this->output = trim($this->output); }

			// wpautop
			if($this->output_wpautop) {

				$this->output = wpautop($this->output);
			}

			// Mask output
			if($this->output_mask_use) {

				$output_lookups = array(

					'output' => $this->output
				);

				if($this->output_mask == '') { $this->output_mask = '#output'; }

				$output_mask = WS_Form_Common::mask_parse($this->output_mask, $output_lookups);

				$this->output = WS_Form_Common::parse_variables_process($output_mask, $form, $submit, 'text/plain');
			}
		}

		public function load_config($config) {

			$this->type = parent::get_config($config, 'action_' . $this->id . '_type');
			if(!in_array($this->type, array('text', 'image', 'speech'))) { $this->type = 'text'; }

			$this->input_type = parent::get_config($config, 'action_' . $this->id . '_input_type', 'field');
			if(!in_array($this->input_type, array('field', 'mask'))) { $this->type = 'field'; }
			$this->input_field = absint(parent::get_config($config, 'action_' . $this->id . '_input_field', ''));
			$this->input_mask = parent::get_config($config, 'action_' . $this->id . '_input_mask', '');

			$this->output_field = absint(parent::get_config($config, 'action_' . $this->id . '_output_field', ''));
			$this->output_mask = parent::get_config($config, 'action_' . $this->id . '_output_mask', '#output');
			$this->output_mask_use = (parent::get_config($config, 'action_' . $this->id . '_output_mask_use', '') == 'on');

			// Text generation
			$this->output_append = (parent::get_config($config, 'action_' . $this->id . '_output_append', '') === 'on');
			$this->output_trim = (parent::get_config($config, 'action_' . $this->id . '_output_trim', '') === 'on');
			$this->output_wpautop = (parent::get_config($config, 'action_' . $this->id . '_output_wpautop', '') === 'on');
			// Temperature is optional. If left blank, no temperature is sent (some models, such as certain reasoning models, do not support temperature)
			$this->temperature = trim(parent::get_config($config, 'action_' . $this->id . '_temperature', ''));
			if($this->temperature !== '') {

				// Temperature controls randomness and must be numeric in the range 0.0 to 2.0 (per the PHP AI Client SDK)
				$this->temperature = floatval($this->temperature);
				if($this->temperature < 0) { $this->temperature = 0; }
				if($this->temperature > 2) { $this->temperature = 2; }
			}
			$this->models_text = parent::get_config($config, 'action_' . $this->id . '_models_text', array());
			if(empty($this->models_text) || !is_array($this->models_text)) { $this->models_text = array(); }

			// Image generation
			$this->image_count = absint(parent::get_config($config, 'action_' . $this->id . '_image_count', '1'));
			$this->models_image = parent::get_config($config, 'action_' . $this->id . '_models_image', array());
			if(empty($this->models_image) || !is_array($this->models_image)) { $this->models_image = array(); }

			// Speech generation
			$this->models_speech = parent::get_config($config, 'action_' . $this->id . '_models_speech', array());
			if(empty($this->models_speech) || !is_array($this->models_speech)) { $this->models_speech = array(); }

			// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- wp_ai_client_default_request_timeout third party filter
			$this->timeout = absint(parent::get_config($config, 'action_' . $this->id . '_timeout', absint(apply_filters('wp_ai_client_default_request_timeout', 30))));
		}

		// Get settings
		public function get_action_settings() {

			$settings = array(

				'meta_keys'		=> array(

					'action_' . $this->id . '_type',

					'action_' . $this->id . '_input_type',
					'action_' . $this->id . '_input_field',
					'action_' . $this->id . '_input_mask',

					'action_' . $this->id . '_output_field',
					'action_' . $this->id . '_output_mask_use',
					'action_' . $this->id . '_output_mask',

					// Text generation
					'action_' . $this->id . '_output_append',
					'action_' . $this->id . '_output_trim',
					'action_' . $this->id . '_output_wpautop',
					'action_' . $this->id . '_temperature',
					'action_' . $this->id . '_models_text',

					// Image generation
					'action_' . $this->id . '_image_count',
					'action_' . $this->id . '_models_image',

					// Speech generation
					'action_' . $this->id . '_models_speech',

					'action_' . $this->id . '_timeout',
				)
			);

			// Wrap settings so they will work with sidebar_html function in admin.js
			$settings = parent::get_settings_wrapper($settings);

			// Add labels
			$settings->label = $this->label;
			$settings->label_action = $this->label_action;

			// Add multiple
			$settings->multiple = $this->multiple;

			// Add events
			$settings->events = $this->events;

			// Add can_repost
			$settings->can_repost = $this->can_repost;

			// Apply filter
			// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- All hooks prefixed with wsf_
			$settings = apply_filters('wsf_action_wp_ai_client_settings', $settings);

			return $settings;
		}

		// Check action is configured properly
		public function check_configured() {

			return WS_Form_Common::abilities_api_enabled() &&
			WS_Form_Common::wp_ai_client_enabled();
		}

		// Meta keys for this action
		public function config_meta_keys($meta_keys = array(), $form_id = 0) {

			// Build config_meta_keys
			$config_meta_keys = array(

				// Type
				'action_' . $this->id . '_type'	=> array(

					'label'				=>	__('Type', 'ws-form'),
					'type'				=>	'select',
					'options'			=>	array(
						array('value' => 'text', 'text' => __('Text', 'ws-form')),
						array('value' => 'image', 'text' => __('Image', 'ws-form')),
//						array('value' => 'speech', 'text' => __('Speech', 'ws-form'))
					),
					'help'				=>	__('Choose which type of content to generate.', 'ws-form'),
					'default'			=>	'text'
				),

				// Input Type
				'action_' . $this->id . '_input_type'	=> array(

					'label'							=>	__('Prompt Type', 'ws-form'),
					'type'							=>	'select',
					'help'							=>	__('Choose how to provide an input.', 'ws-form'),
					'options'						=>	array(

						array('value' => 'field', 'text' => __('Field', 'ws-form')),
						array('value' => 'mask', 'text' => __('Mask', 'ws-form'))
					),
					'default'						=>	'field'
				),

				// Field - Input
				'action_' . $this->id . '_input_field'	=> array(

					'label'						=>	__('Prompt Field', 'ws-form'),
					'type'						=>	'select',
					'options'					=>	'fields',
					'options_blank'				=>	__('Select...', 'ws-form'),
					'fields_filter_attribute'	=>	array('submit_save'),
					'help'						=>	__('Choose which field to use as the input.', 'ws-form'),
					'condition'					=>	array(

						array(

							'logic'			=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'		=>	'action_' . $this->id . '_input_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'	=>	'field'
						)
					)
				),

				// Mask input
				'action_' . $this->id . '_input_mask'	=> array(

					'label'						=>	__('Prompt Mask', 'ws-form'),
					'type'						=>	'html_editor',
					'placeholder'				=>	__('e.g. #field(123)', 'ws-form'),
					'help'						=>	__('Use the input mask to create prompts that include WS Form variables.', 'ws-form'),
					'select_list'				=>	true,
					'rows'						=>	5,
					'condition'					=>	array(

						array(

							'logic'			=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'		=>	'action_' . $this->id . '_input_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'	=>	'mask'
						)
					)
				),

				// Output - Field
				'action_' . $this->id . '_output_field'	=> array(

					'label'						=>	__('Output Field', 'ws-form'),
					'type'						=>	'select',
					'options'					=>	'fields',
					'options_blank'				=>	__('Select...', 'ws-form'),
					'fields_filter_mappable'	=>	false,
					'fields_filter_attribute'	=>	array('html_in', 'submit_save')
				),

				// Output - Use mask
				'action_' . $this->id . '_output_mask_use'	=> array(

					'label'						=>	__('Use Output Mask', 'ws-form'),
					'type'						=>	'checkbox',
					'default'					=>	'',
					'condition'					=>	array(

						array(

							'logic'			=>	'==',
							'logic_previous'	=>	'||',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'		=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'	=>	'text'
						)
					)
				),

				// Output mask
				'action_' . $this->id . '_output_mask'	=> array(

					'label'						=>	__('Output Mask', 'ws-form'),
					'type'						=>	'html_editor',
					'placeholder'				=>	__('#output', 'ws-form'),
					'help'						=>	__('Create an output mask containing WS Form variables. Use #output to insert the AI output. Does not apply if the output field is a file field.', 'ws-form'),
					'select_list'				=>	true,
					'default'					=>	'#output',
					'rows'						=>	5,
					'condition'					=>	array(

						array(

							'logic'				=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'			=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'		=>	'text'
						),

						array(

							'logic'				=>	'==',
							'logic_previous'	=>	'&&',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'			=>	'action_' . $this->id . '_output_mask_use',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'		=>	'on'
						)
					)
				),

				// Completion append
				'action_' . $this->id . '_output_append'	=> array(

					'label'						=>	__('Append Output', 'ws-form'),
					'type'						=>	'checkbox',
					'default'					=>	'',
					'help'						=>	__('If checked, the AI output will be appended to the existing content in the output field.', 'ws-form'),
					'condition'					=>	array(

						array(

							'logic'				=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'			=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'		=>	'text'
						)
					)
				),

				// Output - Trim
				'action_' . $this->id . '_output_trim'	=> array(

					'label'						=>	__('Trim Output', 'ws-form'),
					'type'						=>	'checkbox',
					'default'					=>	'on',
					'help'						=>	__('If checked, the output will be trimmed.', 'ws-form'),
					'condition'					=>	array(

						array(

							'logic'				=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'			=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'		=>	'text'
						)
					)
				),

				// Output - wpautop
				'action_' . $this->id . '_output_wpautop'	=> array(

					'label'						=>	__('Apply WPAutoP to Output', 'ws-form'),
					'type'						=>	'checkbox',
					'default'					=>	'',
					'help'						=>	__('If checked, wpautop will be applied to the output.', 'ws-form'),
					'condition'					=>	array(

						array(

							'logic'			=>	'==',
							'logic_previous'	=>	'||',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'		=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'	=>	'text'
						)
					)
				),

				// Image - Count
				'action_' . $this->id . '_image_count'	=> array(

					'label'						=>	__('Image count', 'ws-form'),
					'type'						=>	'range',
					'min'						=>	1,
					'max'						=>	10,
					'default'					=>	1,
					'help'						=>	__('Specify how many images you would like to create.', 'ws-form'),
					'condition'					=>	array(

						array(

							'logic'			=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'		=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'	=>	'image'
						)
					)
				),

				// Models - Text
				'action_' . $this->id . '_models_text'	=> array(

					'label'				=>	__('Model Preference', 'ws-form'),
					'type'				=>	'repeater',
					'meta_keys'			=>	array(

						'action_' . $this->id . '_model_text'
					),
					'help'				=>	__('Choose your preferred provider and models for this request. Leave blank for automatic.', 'ws-form'),
					'condition'			=>	array(

						array(

							'logic'			=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'		=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'	=>	'text'
						)
					)
				),

				// Model - Text
				'action_' . $this->id . '_model_text'	=> array(

					'label'				=>	__('Model', 'ws-form'),
					'type'				=>	'select',
					'options'			=>	self::options_model_text()
				),

				// Models - Image
				'action_' . $this->id . '_models_image'	=> array(

					'label'				=>	__('Model Preference', 'ws-form'),
					'type'				=>	'repeater',
					'meta_keys'			=>	array(

						'action_' . $this->id . '_model_image'
					),
					'help'				=>	__('Choose your preferred provider and models for this request. Leave blank for automatic.', 'ws-form'),
					'condition'					=>	array(

						array(

							'logic'			=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'		=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'	=>	'image'
						)
					)
				),

				// Model - Image
				'action_' . $this->id . '_model_image'	=> array(

					'label'				=>	__('Model', 'ws-form'),
					'type'				=>	'select',
					'options'			=>	self::options_model_image()
				),

				// Models - Speech
				'action_' . $this->id . '_models_speech'	=> array(

					'label'				=>	__('Model Preference', 'ws-form'),
					'type'				=>	'repeater',
					'meta_keys'			=>	array(

						'action_' . $this->id . '_model_speech'
					),
					'help'				=>	__('Choose your preferred provider and models for this request. Leave blank for automatic.', 'ws-form'),
					'condition'					=>	array(

						array(

							'logic'			=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'		=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'	=>	'speech'
						)
					)
				),

				// Model - Speech
				'action_' . $this->id . '_model_speech'	=> array(

					'label'				=>	__('Model', 'ws-form'),
					'type'				=>	'select',
					'options'			=>	self::options_model_speech()
				),

				// Temperature
				'action_' . $this->id . '_temperature'	=> array(

					'label'						=>	__('Temperature', 'ws-form'),
					'type'						=>	'text',
					'default'					=>	'',
					'placeholder'				=>	__('e.g. 1.0 (0.0 to 2.0)', 'ws-form'),
					'help'						=>	__('Controls randomness: Lowering results in less random completions. As the temperature approaches zero, the model will become deterministic and repetitive. Leave blank to not send a temperature (some models, such as certain reasoning models, do not support temperature).', 'ws-form'),
					'condition'					=>	array(

						array(

							'logic'				=>	'==',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
							'meta_key'			=>	'action_' . $this->id . '_type',
							// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
							'meta_value'		=>	'text'
						)
					)
				),

				// Timeout
				'action_' . $this->id . '_timeout'	=> array(

					'label'						=>	__('API Request Timeout (Seconds)', 'ws-form'),
					'type'						=>	'number',
					'default'					=>	'',

					// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- wp_ai_client_default_request_timeout third party filter
					'placeholder'				=>	absint(apply_filters('wp_ai_client_default_request_timeout', 30))
				)
			);

			// Merge
			$meta_keys = array_merge($meta_keys, $config_meta_keys);

			return $meta_keys;
		}

		public function get_provider_models($capability = array(), $cache_key = 'default') {

			// Admin-only — public config must not list models
			if(!is_admin()) { return array(); }

			static $cache = array();

			if(isset($cache[$cache_key])) { return $cache[$cache_key]; }

			$transient_id = 'wsf_wp_ai_client_models_' . $cache_key;
			$cached = get_transient($transient_id);
			if(is_array($cached)) {

				$cache[$cache_key] = $cached;
				return $cached;
			}

			try {

				// Get registry
				$registry = AiClient::defaultRegistry();

				// Define requirements
				$requirements = new ModelRequirements(
					$capability,
					array()
				);

				// Get providers with models
				$providers_with_models = $registry->findModelsMetadataForSupport($requirements);

				// Build return array
				$return_array = array();

				foreach($providers_with_models as $provider_models) {

					$provider_id = $provider_models->getProvider()->getId();

					$model_ids = array();

					foreach($provider_models->getModels() as $model) {

						$model_id = $model->getId();

						// Skip models with dates (e.g., gpt-4o-2024-08-06, claude-3-5-sonnet-20241022)
						if(preg_match('/\d{4}-?\d{2}-?\d{2}/', $model_id)) {
							continue;
						}

						// Skip models with short date suffixes (e.g., gpt-3.5-turbo-0125, gpt-3.5-turbo-1106)
						if(preg_match('/-\d{4}$/', $model_id)) {
							continue;
						}

						// Skip models with version timestamps (e.g., gemini-1.5-pro-001)
						if(preg_match('/-\d{3}$/', $model_id)) {
							continue;
						}

						// Skip preview/experimental models
						if(preg_match('/-(preview|experimental|beta|alpha)/i', $model_id)) {
							continue;
						}

						$model_ids[] = sanitize_text_field($model_id);
					}

					$return_array[sanitize_text_field($provider_id)] = $model_ids;
				}

				set_transient($transient_id, $return_array, 86400);

			} catch(Exception $e) {

				$return_array = array();
				set_transient($transient_id, $return_array, 300);
			}

			$cache[$cache_key] = $return_array;
			return $return_array;
		}

		public function options_model_text() {

			return self::options_model(

				self::get_provider_models(array(

					CapabilityEnum::textGeneration()
				), 'text')
			);
		}

		public function options_model_image() {

			return self::options_model(

				self::get_provider_models(array(

					CapabilityEnum::imageGeneration()
				), 'image')
			);
		}

		public function options_model_speech() {

			return array();
		}

		public function options_model($provider_models) {

			$options = array();

			foreach($provider_models as $provider => $models) {

				switch($provider) {
						
					case 'openai' :

						$provider_nice = 'OpenAI';
						break;

					default :

						$provider_nice = ucfirst($provider);
				}

				foreach($models as $model) {

					$options[] = array(

						'value' => sprintf(

							'%s,%s',
							$provider,
							$model
						),

						'text' => sprintf(

							'%s: %s',
							$provider_nice,
							$model
						)
					);
				}
			}

			return $options;
		}
	}

	new WS_Form_Action_WP_AI_Client();
